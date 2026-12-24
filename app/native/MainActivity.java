package com.rajiv.neonarcade;

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final int BG = Color.parseColor("#efeefe");

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NeonLanPlugin.class);
        registerPlugin(NeonUpdatePlugin.class);
        super.onCreate(savedInstanceState);

        // Draw edge-to-edge on every Android version, then pad the content so nothing
        // hides under the status bar, notch, navigation bar or keyboard.
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(BG);
        View root = findViewById(android.R.id.content);
        root.setBackgroundColor(BG);
        getWindow().getDecorView().setBackgroundColor(BG);
        WindowInsetsControllerCompat ctl = WindowCompat.getInsetsController(getWindow(), root);
        ctl.setAppearanceLightStatusBars(true);
        ctl.setAppearanceLightNavigationBars(true);
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            v.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom));
            return WindowInsetsCompat.CONSUMED;
        });
    }
}
