package io.github.nitesh123nits.nikhar;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NikharPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
