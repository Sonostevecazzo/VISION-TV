package it.visiontv.privacy.nativeplayer;

import android.net.Uri;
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

    @PluginMethod
    public void play(PluginCall call) {
        final String url = call.getString("url", "");
        if (url == null || url.trim().isEmpty()) {
            call.reject("Indirizzo dello stream mancante.");
            return;
        }
        Uri uri = Uri.parse(url.trim());
        if (!"https".equalsIgnoreCase(uri.getScheme())) {
            call.reject("VISION TV Android richiede uno stream HTTPS. Gli stream HTTP non vengono abilitati automaticamente.");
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
                        .setAllowCrossProtocolRedirects(false)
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
        if (player != null) player.pause();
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
