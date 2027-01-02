package com.salman.agicobot;
public class Boot extends android.content.BroadcastReceiver {
    public void onReceive(android.content.Context c, android.content.Intent i) { Main.schedule(c); }
}
