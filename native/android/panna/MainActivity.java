package io.github.nitesh123nits.panna;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PannaPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
