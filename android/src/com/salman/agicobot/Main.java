package com.salman.agicobot;

import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.*;
import android.security.keystore.*;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.webkit.CookieManager;
import android.widget.*;
import java.io.*;
import java.net.*;
import org.json.*;
import java.security.KeyStore;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;

public class Main extends Activity {
    static final String TARGET = "https://andbutnjkymspktcwgft.supabase.co/functions/v1/portal-import";
    static final String URL0 = "https://panel.agico.com.pk/#/dashboard";
    boolean opening; int account; String report = ""; WebView web; TextView status; Button run; boolean running;
    final Handler ui = new Handler();
    final Runnable timeout = new Runnable() { public void run() { next("failed: took more than 10 minutes"); } };

    public void onCreate(Bundle s) {
        super.onCreate(s);
        getWindow().setStatusBarColor(0xFF0F3D3E);
        LinearLayout root = column();
        root.setFitsSystemWindows(true);
        root.setBackgroundColor(0xFFF4F8F6);
        LinearLayout head = column(); head.setBackgroundColor(0xFF0F3D3E); head.setPadding(dp(20), dp(18), dp(20), dp(18));
        head.addView(text("AGICO Bot", 24, Color.WHITE, true));
        head.addView(text("Claim status sync, every night at 3:00", 14, 0xFFB9D5CC, false));
        root.addView(head);
        LinearLayout card = column(); card.setPadding(dp(18), dp(16), dp(18), dp(16)); card.setBackground(shape(Color.WHITE, 0xFFDCE8E3));
        final TextView headline = text("Ready", 20, 0xFF14232B, true);
        status = text("", 14, 0xFF4B5E66, false); status.setLineSpacing(0, 1.2f);
        card.addView(headline); card.addView(status);
        add(root, card, 16);
        status.addTextChangedListener(new android.text.TextWatcher() {
            public void beforeTextChanged(CharSequence c, int a, int b, int d) {}
            public void onTextChanged(CharSequence c, int a, int b, int d) {}
            public void afterTextChanged(android.text.Editable e) {
                String t = e.toString();
                boolean bad = t.contains("failed") || t.contains("Failed") || t.contains("Could not");
                headline.setText(running ? "Syncing" : bad ? "Needs attention" : t.contains("updated") ? "Synced" : "Ready");
                headline.setTextColor(bad && !running ? 0xFFA8321F : 0xFF12836A);
            }
        });
        status.setText(prefs().getString("last", "Add your logins in Settings, then tap Run now."));
        run = button("Run now", 0xFF12836A, 0xFF12836A, Color.WHITE, new View.OnClickListener() { public void onClick(View v) { start(); } });
        add(root, run, 12);
        LinearLayout row = new LinearLayout(this);
        tool(row, "Settings", new View.OnClickListener() { public void onClick(View v) { settings(); } });
        tool(row, "3 am access", new View.OnClickListener() { public void onClick(View v) {
            startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_OVERLAY_PERMISSION, android.net.Uri.parse("package:" + getPackageName()))); } });
        tool(row, "Key code", new View.OnClickListener() { public void onClick(View v) { copyKeyCode(); } });
        add(root, row, 8);
        web = new WebView(this);
        LinearLayout.LayoutParams fill = new LinearLayout.LayoutParams(-1, 0, 1); fill.topMargin = dp(12);
        root.addView(web, fill);
        web.setVisibility(View.INVISIBLE);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            // Only the portal may load: it is the only page allowed to ask for the password.
            public boolean shouldOverrideUrlLoading(WebView v, String url) { return !url.startsWith("https://panel.agico.com.pk/"); }
            public void onPageFinished(WebView v, String url) {
                if (running && opening && url.equals("about:blank")) { openPortal(); return; }
                if (running && !opening && url.startsWith("https://panel.agico.com.pk/")) v.evaluateJavascript("if(!window.__bot){" + script("xlsx.full.min.js") + "\n;window.fromPortal=(function(){" + script("parser.js") + "\nreturn fromPortal})()}" + script("bot.js"), null);
            }
        });
        setContentView(root);
        schedule(this);
        handle(getIntent());
    }

    protected void onNewIntent(Intent i) { super.onNewIntent(i); handle(i); }

    void handle(Intent i) {
        if (!i.getBooleanExtra("night", false)) return;
        i.removeExtra("night");
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        schedule(this);
        if (!running) start();
    }

    // Next 3:00 am. An alarm-clock alarm still fires while the phone is dozing.
    static void schedule(Context c) {
        java.util.Calendar t = java.util.Calendar.getInstance();
        t.set(java.util.Calendar.HOUR_OF_DAY, 3); t.set(java.util.Calendar.MINUTE, 0); t.set(java.util.Calendar.SECOND, 0);
        if (t.getTimeInMillis() <= System.currentTimeMillis() + 60000) t.add(java.util.Calendar.DATE, 1);
        PendingIntent p = PendingIntent.getActivity(c, 3, new Intent(c, Main.class).putExtra("night", true)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        try { ((AlarmManager) c.getSystemService(ALARM_SERVICE)).setAlarmClock(new AlarmManager.AlarmClockInfo(t.getTimeInMillis(), p), p); }
        catch (SecurityException e) { android.util.Log.w("bot", "exact alarms are not allowed", e); }
    }

    int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
    LinearLayout column() { LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); return l; }
    TextView text(String s, int size, int color, boolean bold) {
        TextView t = new TextView(this); t.setText(s); t.setTextSize(size); t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        return t;
    }
    GradientDrawable shape(int fill, int edge) {
        GradientDrawable g = new GradientDrawable(); g.setColor(fill); g.setCornerRadius(dp(14)); g.setStroke(dp(1), edge); return g;
    }
    void add(LinearLayout p, View v, int top) {
        LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(-1, -2); l.setMargins(dp(16), dp(top), dp(16), 0); p.addView(v, l);
    }
    Button button(String label, int fill, int edge, int color, View.OnClickListener c) {
        Button b = new Button(this); b.setText(label); b.setAllCaps(false); b.setTextSize(16); b.setTextColor(color);
        b.setBackground(shape(fill, edge)); b.setStateListAnimator(null); b.setMinHeight(dp(52)); b.setOnClickListener(c); return b;
    }
    void tool(LinearLayout row, String label, View.OnClickListener c) {
        Button b = button(label, Color.TRANSPARENT, 0xFFC5D8D1, 0xFF0F3D3E, c); b.setTextSize(14);
        LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(0, -2, 1); l.setMargins(row.getChildCount() == 0 ? 0 : dp(8), 0, 0, 0); row.addView(b, l);
    }

    void start() {
        if (get("user").isEmpty() || get("pass").isEmpty()) { settings(); return; }
        account = 0; report = "";
        running = true; run.setEnabled(false); run.setAlpha(0.5f); web.setVisibility(View.VISIBLE); status.setText("Opening portal");
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        openAccount();
    }

    void openAccount() {
        ui.removeCallbacks(timeout);
        opening = true;
        status.setText("Opening portal for account " + (account + 1));
        web.loadUrl("about:blank");
    }

    void openPortal() {
        opening = false;
        CookieManager.getInstance().removeAllCookies(null);
        WebStorage.getInstance().deleteAllData();
        web.clearCache(true);
        ui.postDelayed(timeout, 600000);
        web.loadUrl(URL0);
    }

    void finishRun(String msg) {
        if (!running) return;
        running = false; run.setEnabled(true); run.setAlpha(1f); web.setVisibility(View.INVISIBLE); ui.removeCallbacks(timeout);
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        String line = msg + "\n" + java.text.DateFormat.getDateTimeInstance().format(new java.util.Date());
        status.setText(line);
        prefs().edit().putString("last", line).apply();
    }

    class Bridge {
        @JavascriptInterface public String user() { return running ? get(account == 0 ? "user" : "user2") : ""; }
        @JavascriptInterface public String pass() { return running ? get(account == 0 ? "pass" : "pass2") : ""; }
        @JavascriptInterface public void log(final String m) { ui.post(new Runnable() { public void run() { status.setText(m); } }); }
        @JavascriptInterface public void fail(final String m) { ui.post(new Runnable() { public void run() { next("failed: " + m); } }); }
        @JavascriptInterface public void done(final String json) { ui.post(new Runnable() { public void run() { if (running) upload(json); } }); }
    }

    void upload(final String json) {
        ui.removeCallbacks(timeout);
        status.setText("Uploading account " + (account + 1));
        final String targets = prefs().getString("targets", TARGET), key = get("key");
        new Thread() { public void run() {
            final StringBuilder out = new StringBuilder();
            try {
                JSONArray rows = new JSONArray(json);
                if (rows.length() == 0) out.append("no claims found in the Excel");
                int n = 0;
                for (String url : targets.split("\\s+")) {
                    if (url.isEmpty() || rows.length() == 0) continue;
                    n++;
                    try { out.append("\n  Project " + n + ": " + rows.length() + " claims read, " + send(url, key, rows) + " updated"); }
                    catch (Exception e) { out.append("\n  Project " + n + " failed: " + e.getMessage()); }
                }
            } catch (Exception e) { out.append("failed: " + e.getMessage()); }
            ui.post(new Runnable() { public void run() {
                if (!running) return;
                next(out.toString());
            } });
        } }.start();
    }

    void next(String result) {
        if (!running) return;
        report += "Account " + (account + 1) + ": " + result + "\n";
        if (account == 0 && !get("user2").isEmpty()) { account = 1; openAccount(); }
        else finishRun(report.trim());
    }

    static int send(String url, String key, JSONArray rows) throws Exception {
        if (!url.startsWith("https://")) throw new IOException("address must start with https://");
        int updated = 0;
        for (int i = 0; i < rows.length(); i += 500) {
            JSONArray part = new JSONArray();
            for (int j = i; j < Math.min(i + 500, rows.length()); j++) part.put(rows.get(j));
            HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(30000); c.setReadTimeout(60000); c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json");
            c.setRequestProperty("x-bot-key", key);
            OutputStream o = c.getOutputStream();
            o.write(new JSONObject().put("rows", part).toString().getBytes("UTF-8")); o.close();
            int code = c.getResponseCode();
            if (code != 200) throw new IOException(code == 401 ? "key code not registered" : "server error " + code);
            java.util.Scanner in = new java.util.Scanner(c.getInputStream(), "UTF-8").useDelimiter("\\A");
            updated += new JSONObject(in.next()).getInt("updated");
            in.close();
        }
        return updated;
    }

    void copyKeyCode() {
        try {
            if (get("key").isEmpty()) {
                byte[] r = new byte[32]; new java.security.SecureRandom().nextBytes(r);
                put("key", hex(r));
            }
            String code = hex(java.security.MessageDigest.getInstance("SHA-256").digest(get("key").getBytes("UTF-8")));
            ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("key code", code));
            status.setText("Key code copied:\n" + code);
        } catch (Exception e) { status.setText("Could not make the key code: " + e.getMessage()); }
    }

    static String hex(byte[] b) { StringBuilder s = new StringBuilder(); for (byte x : b) s.append(String.format("%02x", x & 255)); return s.toString(); }

    String script(String name) {
        try {
            InputStream in = getAssets().open(name);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] b = new byte[4096]; int n;
            while ((n = in.read(b)) > 0) out.write(b, 0, n);
            in.close();
            return out.toString("UTF-8");
        } catch (IOException e) { throw new RuntimeException(e); }
    }

    SharedPreferences prefs() { return getSharedPreferences("bot", MODE_PRIVATE); }

    // Login is encrypted with a key held by the Android Keystore.
    SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore"); ks.load(null);
        if (!ks.containsAlias("bot")) {
            KeyGenerator g = KeyGenerator.getInstance("AES", "AndroidKeyStore");
            g.init(new KeyGenParameterSpec.Builder("bot", KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes("GCM").setEncryptionPaddings("NoPadding").build());
            g.generateKey();
        }
        return (SecretKey) ks.getKey("bot", null);
    }

    void put(String name, String value) {
        try {
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(Cipher.ENCRYPT_MODE, key());
            String v = Base64.encodeToString(c.getIV(), Base64.NO_WRAP) + ":" + Base64.encodeToString(c.doFinal(value.getBytes("UTF-8")), Base64.NO_WRAP);
            prefs().edit().putString(name, v).apply();
        } catch (Exception e) { status.setText("Could not save: " + e.getMessage()); }
    }

    String get(String name) {
        try {
            String[] v = prefs().getString(name, "").split(":");
            if (v.length != 2) return "";
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(v[0], Base64.NO_WRAP)));
            return new String(c.doFinal(Base64.decode(v[1], Base64.NO_WRAP)), "UTF-8");
        } catch (Exception e) { return ""; }
    }

    void settings() {
        LinearLayout box = new LinearLayout(this); box.setOrientation(LinearLayout.VERTICAL); box.setPadding(40, 20, 40, 0);
        final EditText u = new EditText(this); u.setHint("Portal user ID"); u.setSingleLine(); u.setText(get("user")); box.addView(u);
        final EditText p = new EditText(this); p.setHint("Password"); p.setSingleLine();
        p.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD);
        p.setText(get("pass")); box.addView(p);
        final EditText u2 = new EditText(this); u2.setHint("Second user ID"); u2.setSingleLine(); u2.setText(get("user2")); box.addView(u2);
        final EditText p2 = new EditText(this); p2.setHint("Second password"); p2.setSingleLine(); p2.setInputType(p.getInputType()); p2.setText(get("pass2")); box.addView(p2);
        final EditText t = new EditText(this); t.setHint("Upload addresses, one per line"); t.setText(prefs().getString("targets", TARGET)); box.addView(t);
        ScrollView scroll = new ScrollView(this); scroll.addView(box);
        new AlertDialog.Builder(this).setTitle("Settings").setView(scroll)
            .setPositiveButton("Save", new DialogInterface.OnClickListener() { public void onClick(DialogInterface d, int w) {
                put("user", u.getText().toString().trim()); put("pass", p.getText().toString()); put("user2", u2.getText().toString().trim()); put("pass2", p2.getText().toString());
                prefs().edit().putString("targets", t.getText().toString().trim()).apply(); status.setText("Saved. Tap Run now."); } })
            .setNegativeButton("Cancel", null).show();
    }
}
