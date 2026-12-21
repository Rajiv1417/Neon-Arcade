package com.rajiv.neonarcade;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.net.wifi.WifiManager;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.io.PrintWriter;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Offline multiplayer over WiFi / mobile hotspot.
 * Host: TCP server (newline-delimited JSON) + UDP broadcast beacon for discovery.
 * Guest: UDP listener to find hosts + TCP client.
 */
@CapacitorPlugin(name = "NeonLan")
public class NeonLanPlugin extends Plugin {
    private static final int DISC_PORT = 47822;

    private static class Client {
        String id;
        Socket socket;
        PrintWriter out;
    }

    private final Map<String, Client> clients = new ConcurrentHashMap<>();
    private final ExecutorService sender = Executors.newSingleThreadExecutor();
    private volatile boolean hosting = false;
    private volatile boolean discovering = false;
    private ServerSocket server;
    private DatagramSocket discSocket;
    private Socket hostSocket;
    private PrintWriter hostOut;
    private WifiManager.MulticastLock lock;
    private int clientSeq = 0;

    /* ---------------- host ---------------- */
    @PluginMethod
    public void startHost(PluginCall call) {
        stopHostInternal();
        final int port = call.getInt("port", 47821);
        final String beacon;
        try {
            JSObject b = new JSObject();
            b.put("t", "neon");
            b.put("name", call.getString("name", "Host"));
            b.put("code", call.getString("code", ""));
            b.put("game", call.getString("game", ""));
            b.put("port", port);
            beacon = b.toString();
            server = new ServerSocket();
            server.setReuseAddress(true);
            server.bind(new InetSocketAddress(port));
        } catch (Exception e) {
            call.reject("Server start failed: " + e.getMessage());
            return;
        }
        hosting = true;
        new Thread(() -> {
            while (hosting) {
                try {
                    Socket s = server.accept();
                    s.setTcpNoDelay(true);
                    Client c = new Client();
                    c.id = "lan" + (++clientSeq);
                    c.socket = s;
                    c.out = new PrintWriter(new BufferedWriter(new OutputStreamWriter(s.getOutputStream(), StandardCharsets.UTF_8)), true);
                    clients.put(c.id, c);
                    JSObject j = new JSObject();
                    j.put("id", c.id);
                    notifyListeners("lanJoin", j);
                    readClient(c);
                } catch (IOException e) {
                    if (!hosting) break;
                }
            }
        }, "neonlan-accept").start();
        new Thread(() -> {
            try (DatagramSocket ds = new DatagramSocket()) {
                ds.setBroadcast(true);
                byte[] data = beacon.getBytes(StandardCharsets.UTF_8);
                while (hosting) {
                    for (InetAddress a : broadcastAddresses()) {
                        try {
                            ds.send(new DatagramPacket(data, data.length, a, DISC_PORT));
                        } catch (IOException ignored) {
                        }
                    }
                    Thread.sleep(1000);
                }
            } catch (Exception ignored) {
            }
        }, "neonlan-beacon").start();
        JSObject r = new JSObject();
        r.put("ips", ipList());
        call.resolve(r);
    }

    private void readClient(final Client c) {
        new Thread(() -> {
            try (BufferedReader in = new BufferedReader(new InputStreamReader(c.socket.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = in.readLine()) != null) {
                    JSObject j = new JSObject();
                    j.put("id", c.id);
                    j.put("data", line);
                    notifyListeners("lanMsg", j);
                }
            } catch (IOException ignored) {
            }
            if (clients.remove(c.id) != null) {
                JSObject j = new JSObject();
                j.put("id", c.id);
                notifyListeners("lanLeave", j);
            }
        }, "neonlan-read-" + c.id).start();
    }

    @PluginMethod
    public void send(PluginCall call) {
        final Client c = clients.get(call.getString("id", ""));
        final String data = call.getString("data", "");
        if (c != null) sender.execute(() -> c.out.println(data));
        call.resolve();
    }

    @PluginMethod
    public void stopHost(PluginCall call) {
        stopHostInternal();
        call.resolve();
    }

    private void stopHostInternal() {
        hosting = false;
        try {
            if (server != null) server.close();
        } catch (IOException ignored) {
        }
        server = null;
        for (Client c : clients.values()) {
            try {
                c.socket.close();
            } catch (IOException ignored) {
            }
        }
        clients.clear();
    }

    /* ---------------- discovery ---------------- */
    @PluginMethod
    public void startDiscovery(PluginCall call) {
        stopDiscoveryInternal();
        try {
            WifiManager wm = (WifiManager) getContext().getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            if (wm != null) {
                lock = wm.createMulticastLock("neonlan");
                lock.setReferenceCounted(false);
                lock.acquire();
            }
            discSocket = new DatagramSocket(null);
            discSocket.setReuseAddress(true);
            discSocket.setBroadcast(true);
            discSocket.bind(new InetSocketAddress(DISC_PORT));
        } catch (Exception e) {
            call.reject("Discovery failed: " + e.getMessage());
            return;
        }
        discovering = true;
        new Thread(() -> {
            byte[] buf = new byte[2048];
            while (discovering) {
                try {
                    DatagramPacket p = new DatagramPacket(buf, buf.length);
                    discSocket.receive(p);
                    String s = new String(p.getData(), 0, p.getLength(), StandardCharsets.UTF_8);
                    JSObject j = new JSObject(s);
                    if (!"neon".equals(j.getString("t"))) continue;
                    j.put("ip", p.getAddress().getHostAddress());
                    notifyListeners("lanHost", j);
                } catch (Exception e) {
                    if (!discovering) break;
                }
            }
        }, "neonlan-disc").start();
        call.resolve();
    }

    @PluginMethod
    public void stopDiscovery(PluginCall call) {
        stopDiscoveryInternal();
        call.resolve();
    }

    private void stopDiscoveryInternal() {
        discovering = false;
        if (discSocket != null) discSocket.close();
        discSocket = null;
        if (lock != null && lock.isHeld()) lock.release();
    }

    /* ---------------- guest ---------------- */
    @PluginMethod
    public void connect(final PluginCall call) {
        final String ip = call.getString("ip", "");
        final int port = call.getInt("port", 47821);
        disconnectInternal();
        new Thread(() -> {
            try {
                Socket s = new Socket();
                s.connect(new InetSocketAddress(ip, port), 6000);
                s.setTcpNoDelay(true);
                hostSocket = s;
                hostOut = new PrintWriter(new BufferedWriter(new OutputStreamWriter(s.getOutputStream(), StandardCharsets.UTF_8)), true);
                call.resolve();
            } catch (Exception e) {
                call.reject("Connect failed: " + e.getMessage());
                return;
            }
            final Socket mine = hostSocket;
            try (BufferedReader in = new BufferedReader(new InputStreamReader(mine.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = in.readLine()) != null) {
                    JSObject j = new JSObject();
                    j.put("data", line);
                    notifyListeners("lanData", j);
                }
            } catch (IOException ignored) {
            }
            if (mine == hostSocket) notifyListeners("lanClosed", new JSObject());
        }, "neonlan-client").start();
    }

    @PluginMethod
    public void sendHost(PluginCall call) {
        final String data = call.getString("data", "");
        final PrintWriter out = hostOut;
        if (out != null) sender.execute(() -> out.println(data));
        call.resolve();
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        disconnectInternal();
        call.resolve();
    }

    private void disconnectInternal() {
        Socket s = hostSocket;
        hostSocket = null;
        hostOut = null;
        try {
            if (s != null) s.close();
        } catch (IOException ignored) {
        }
    }

    @PluginMethod
    public void getIps(PluginCall call) {
        JSObject r = new JSObject();
        r.put("ips", ipList());
        call.resolve(r);
    }

    /* opens a link (e.g. the new APK) in the phone's browser / download manager */
    @PluginMethod
    public void openUrl(PluginCall call) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(call.getString("url", "")));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    /* ---------------- helpers ---------------- */
    private JSArray ipList() {
        JSArray a = new JSArray();
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InetAddress ad : Collections.list(ni.getInetAddresses())) {
                    if (ad instanceof Inet4Address && !ad.isLoopbackAddress()) a.put(ad.getHostAddress());
                }
            }
        } catch (Exception ignored) {
        }
        return a;
    }

    private List<InetAddress> broadcastAddresses() {
        List<InetAddress> out = new ArrayList<>();
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InterfaceAddress ia : ni.getInterfaceAddresses()) {
                    if (ia.getBroadcast() != null) out.add(ia.getBroadcast());
                }
            }
            out.add(InetAddress.getByName("255.255.255.255"));
        } catch (Exception ignored) {
        }
        return out;
    }

    @Override
    protected void handleOnDestroy() {
        stopHostInternal();
        stopDiscoveryInternal();
        disconnectInternal();
        super.handleOnDestroy();
    }
}
