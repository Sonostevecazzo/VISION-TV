package it.visiontv.privacy.nativeplayer;

import android.net.Uri;
import android.os.Build;
import android.app.PictureInPictureParams;
import android.util.Rational;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.FrameLayout;

import androidx.activity.OnBackPressedCallback;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.datasource.HttpDataSource;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.MediaSource;
import androidx.media3.exoplayer.source.ProgressiveMediaSource;
import androidx.media3.exoplayer.hls.HlsMediaSource;
import androidx.media3.ui.PlayerView;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.HashMap;
import java.util.Iterator;
import java.util.Locale;
import java.util.Map;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import android.content.SharedPreferences;
import android.util.Base64;

@CapacitorPlugin(name = "NativePlayer")
public final class NativePlayerPlugin extends Plugin {
    private static final String USER_AGENT = "VISION-TV/1.0 (Android)";
    private ExoPlayer player;
    private PlayerView playerView;
    private FrameLayout overlay;
    private ViewGroup contentRoot;
    private OnBackPressedCallback backCallback;
    private boolean fullscreen = false;
    private boolean muted = false;
    private int lastLeft;
    private int lastTop;
    private int lastWidth;
    private int lastHeight;


    private static final String PREFS = "vision_xtream_secure";
    private static final String KEY_ALIAS = "vision_tv_xtream_aes_key";

    @PluginMethod
    public void saveXtreamCredentials(PluginCall call) {
        String server = call.getString("server", "");
        String username = call.getString("username", "");
        String password = call.getString("password", "");
        if (server == null || username == null || password == null ||
            server.isEmpty() || username.isEmpty() || password.isEmpty()) {
            call.reject("Credenziali incomplete."); return;
        }
        try {
            String payload = server + "\n" + username + "\n" + password;
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, getOrCreateSecretKey());
            byte[] iv = cipher.getIV();
            byte[] encrypted = cipher.doFinal(payload.getBytes(StandardCharsets.UTF_8));
            SharedPreferences prefs = getContext().getSharedPreferences(PREFS, android.content.Context.MODE_PRIVATE);
            boolean ok = prefs.edit().putString("iv", Base64.encodeToString(iv, Base64.NO_WRAP))
                .putString("data", Base64.encodeToString(encrypted, Base64.NO_WRAP)).commit();
            if (!ok) throw new Exception("Salvataggio non riuscito");
            call.resolve();
        } catch (Exception e) { call.reject("Impossibile cifrare le credenziali Xtream."); }
    }

    @PluginMethod
    public void getXtreamCredentials(PluginCall call) {
        try {
            SharedPreferences prefs = getContext().getSharedPreferences(PREFS, android.content.Context.MODE_PRIVATE);
            String ivText = prefs.getString("iv", null), dataText = prefs.getString("data", null);
            JSObject result = new JSObject();
            if (ivText == null || dataText == null) {
                result.put("saved", false); call.resolve(result); return;
            }
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateSecretKey(),
                new GCMParameterSpec(128, Base64.decode(ivText, Base64.NO_WRAP)));
            String[] values = new String(cipher.doFinal(Base64.decode(dataText, Base64.NO_WRAP)),
                StandardCharsets.UTF_8).split("\n", 3);
            if (values.length != 3) throw new Exception("Dati non validi");
            result.put("saved", true); result.put("server", values[0]);
            result.put("username", values[1]); result.put("password", values[2]);
            call.resolve(result);
        } catch (Exception e) { call.reject("Credenziali cifrate non leggibili: accedi nuovamente."); }
    }

    @PluginMethod
    public void clearXtreamCredentials(PluginCall call) {
        getContext().getSharedPreferences(PREFS, android.content.Context.MODE_PRIVATE).edit().clear().commit();
        call.resolve();
    }

    private SecretKey getOrCreateSecretKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore");
        keyStore.load(null);
        if (keyStore.containsAlias(KEY_ALIAS)) return (SecretKey) keyStore.getKey(KEY_ALIAS, null);
        KeyGenerator generator = KeyGenerator.getInstance("AES", "AndroidKeyStore");
        android.security.keystore.KeyGenParameterSpec spec =
            new android.security.keystore.KeyGenParameterSpec.Builder(KEY_ALIAS,
                android.security.keystore.KeyProperties.PURPOSE_ENCRYPT |
                android.security.keystore.KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(android.security.keystore.KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(android.security.keystore.KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true).build();
        generator.init(spec);
        return generator.generateKey();
    }

    @PluginMethod
    public void play(PluginCall call) {
        final String url = call.getString("url", "");
        if (url == null || url.trim().isEmpty()) {
            call.reject("Indirizzo dello stream mancante.");
            return;
        }
        Uri uri = Uri.parse(url.trim());
        String scheme = uri.getScheme();
        if (!"https".equalsIgnoreCase(scheme) && !"http".equalsIgnoreCase(scheme)) {
            call.reject("Protocollo non supportato: sono ammessi soltanto HTTP e HTTPS.");
            return;
        }
        if (uri.getHost() == null) {
            call.reject("Indirizzo dello stream non valido.");
            return;
        }

        final int left = number(call, "left");
        final int top = number(call, "top");
        final int width = Math.max(1, number(call, "width"));
        final int height = Math.max(1, number(call, "height"));
        final Map<String, String> headers = readHeaders(call.getObject("headers"));

        getActivity().runOnUiThread(() -> {
            try {
                ensureOverlay();
                lastLeft = left;
                lastTop = top;
                lastWidth = width;
                lastHeight = height;
                fullscreen = false;
                if (backCallback != null) backCallback.setEnabled(false);
                applyBounds();

                releasePlayerOnly();
                player = new ExoPlayer.Builder(getContext()).build();
                playerView.setPlayer(player);
                playerView.setUseController(false);
                playerView.setControllerAutoShow(false);
                playerView.setKeepContentOnPlayerReset(true);
                playerView.setShowBuffering(PlayerView.SHOW_BUFFERING_WHEN_PLAYING);
                playerView.setVisibility(android.view.View.VISIBLE);

                player.addListener(new Player.Listener() {
                    @Override
                    public void onPlayerError(PlaybackException error) {
                        JSObject data = new JSObject();
                        data.put("code", error.getErrorCodeName());
                        notifyListeners("playerError", data);
                    }
                });

                DefaultHttpDataSource.Factory dataSourceFactory =
                    new DefaultHttpDataSource.Factory()
                        .setUserAgent(headers.containsKey("User-Agent") ? headers.get("User-Agent") : USER_AGENT)
                        .setConnectTimeoutMs(15000)
                        .setReadTimeoutMs(30000)
                        .setAllowCrossProtocolRedirects(true)
                        .setDefaultRequestProperties(headers);

                boolean isHls = isHls(uri);
                MediaItem.Builder itemBuilder = new MediaItem.Builder().setUri(uri);
                if (isHls) itemBuilder.setMimeType(MimeTypes.APPLICATION_M3U8);
                MediaItem item = itemBuilder.build();
                MediaSource source = isHls
                    ? new HlsMediaSource.Factory(dataSourceFactory).createMediaSource(item)
                    : new ProgressiveMediaSource.Factory(dataSourceFactory).createMediaSource(item);

                player.setMediaSource(source);
                player.prepare();
                player.play();
                call.resolve();
            } catch (Exception error) {
                releasePlayerOnly();
                call.reject("Impossibile inizializzare il player Android.", "PLAYER_INIT_FAILED");
            }
        });
    }

    @PluginMethod
    public void resize(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (playerView != null && !fullscreen) {
                lastLeft = number(call, "left");
                lastTop = number(call, "top");
                lastWidth = Math.max(1, number(call, "width"));
                lastHeight = Math.max(1, number(call, "height"));
                applyBounds();
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void pause(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (player != null) player.pause();
            call.resolve();
        });
    }

    @PluginMethod
    public void resume(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (player != null) player.play();
            call.resolve();
        });
    }

    @PluginMethod
    public void setMuted(PluginCall call) {
        final boolean nextMuted = Boolean.TRUE.equals(call.getBoolean("muted", false));
        getActivity().runOnUiThread(() -> {
            muted = nextMuted;
            if (player != null) player.setVolume(muted ? 0f : 1f);
            call.resolve();
        });
    }

    @PluginMethod
    public void setFullscreen(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        getActivity().runOnUiThread(() -> {
            setFullscreenInternal(enabled);
            JSObject result = new JSObject();
            result.put("fullscreen", fullscreen);
            call.resolve(result);
        });
    }

    @PluginMethod
    public void enterPictureInPicture(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            call.reject("Picture-in-Picture richiede Android 8.0 o successivo.");
            return;
        }
        if (player == null || playerView == null) {
            call.reject("Avvia prima un canale per usare il mini-player.");
            return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                PictureInPictureParams params = new PictureInPictureParams.Builder()
                    .setAspectRatio(new Rational(16, 9))
                    .build();
                boolean entered = getActivity().enterPictureInPictureMode(params);
                if (entered) call.resolve();
                else call.reject("Android non ha consentito l'attivazione del mini-player.");
            } catch (Exception error) {
                call.reject("Impossibile attivare il mini-player.");
            }
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            fullscreen = false;
            if (backCallback != null) backCallback.setEnabled(false);
            releasePlayerOnly();
            if (contentRoot != null && overlay != null) {
                contentRoot.removeView(overlay);
                overlay = null;
                playerView = null;
            }
            call.resolve();
        });
    }

    private void ensureOverlay() {
        if (overlay != null && playerView != null) return;
        android.view.View root = getActivity().findViewById(android.R.id.content);
        if (!(root instanceof ViewGroup)) throw new IllegalStateException("Android content root unavailable");
        contentRoot = (ViewGroup) root;
        overlay = new FrameLayout(getContext());
        overlay.setClipChildren(true);
        overlay.setClipToPadding(true);
        overlay.setBackgroundColor(android.graphics.Color.TRANSPARENT);
        playerView = new PlayerView(getContext());
        playerView.setBackgroundColor(android.graphics.Color.BLACK);
        playerView.setUseController(false);
        playerView.setControllerAutoShow(false);
        FrameLayout.LayoutParams playerParams = new FrameLayout.LayoutParams(1, 1, Gravity.TOP | Gravity.LEFT);
        overlay.addView(playerView, playerParams);
        contentRoot.addView(overlay, new ViewGroup.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT
        ));

        if (backCallback == null) {
            backCallback = new OnBackPressedCallback(false) {
                @Override
                public void handleOnBackPressed() {
                    setFullscreenInternal(false);
                }
            };
            getActivity().getOnBackPressedDispatcher().addCallback(getActivity(), backCallback);
        }
    }

    private void setFullscreenInternal(boolean enabled) {
        if (playerView == null) return;
        fullscreen = enabled;
        if (backCallback != null) backCallback.setEnabled(enabled);
        playerView.setUseController(enabled);
        playerView.setControllerAutoShow(enabled);
        applyBounds();
        if (enabled) playerView.showController();
        JSObject data = new JSObject();
        data.put("fullscreen", enabled);
        notifyListeners("fullscreenChanged", data);
    }

    private void applyBounds() {
        if (playerView == null || overlay == null || contentRoot == null) return;
        final float density = getContext().getResources().getDisplayMetrics().density;
        int x = fullscreen ? 0 : dp(lastLeft, density);
        int y = fullscreen ? 0 : dp(lastTop, density);
        int width = fullscreen
            ? contentRoot.getWidth()
            : dp(lastWidth, density);
        int height = fullscreen
            ? contentRoot.getHeight()
            : dp(lastHeight, density);
        FrameLayout.LayoutParams params = new FrameLayout.LayoutParams(
            Math.max(1, width), Math.max(1, height), Gravity.TOP | Gravity.LEFT
        );
        params.leftMargin = x;
        params.topMargin = y;
        playerView.setLayoutParams(params);
        playerView.requestLayout();
    }

    private void releasePlayerOnly() {
        if (playerView != null) playerView.setPlayer(null);
        if (player != null) {
            player.release();
            player = null;
        }
    }

    private static int number(PluginCall call, String key) {
        Double value = call.getDouble(key);
        return value == null ? 0 : value.intValue();
    }

    private static int dp(int value, float density) {
        return Math.round(value * density);
    }

    private static boolean isHls(Uri uri) {
        String path = uri.getPath();
        if (path == null) return false;
        return path.toLowerCase(Locale.ROOT).endsWith(".m3u8");
    }

    private static Map<String, String> readHeaders(JSObject input) {
        Map<String, String> result = new HashMap<>();
        if (input == null) return result;
        Iterator<String> keys = input.keys();
        int count = 0;
        while (keys.hasNext() && count < 24) {
            String key = keys.next();
            String value = input.optString(key, "").trim();
            if (key == null || value.isEmpty() || value.contains("\r") || value.contains("\n")) continue;
            String normalized = key.trim();
            if (!normalized.matches("[!#$%&'*+.^_\u0060|~0-9A-Za-z-]+")) continue;
            String lower = normalized.toLowerCase(Locale.ROOT);
            if ("host".equals(lower) || "content-length".equals(lower) ||
                "connection".equals(lower) || "transfer-encoding".equals(lower)) continue;
            if ("user-agent".equals(lower)) normalized = "User-Agent";
            else if ("referer".equals(lower) || "referrer".equals(lower)) normalized = "Referer";
            else if ("origin".equals(lower)) normalized = "Origin";
            result.put(normalized, value);
            count++;
        }
        return result;
    }

    @Override
    protected void handleOnPause() {
        if (player != null && (Build.VERSION.SDK_INT < Build.VERSION_CODES.N || !getActivity().isInPictureInPictureMode())) player.pause();
        super.handleOnPause();
    }

    @Override
    protected void handleOnDestroy() {
        releasePlayerOnly();
        if (contentRoot != null && overlay != null) contentRoot.removeView(overlay);
        overlay = null;
        playerView = null;
        super.handleOnDestroy();
    }
}
