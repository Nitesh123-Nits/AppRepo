package io.github.nitesh123nits.savedesk;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SaveDeskPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
