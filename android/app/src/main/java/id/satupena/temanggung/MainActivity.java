package id.satupena.temanggung;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewParent;
import android.view.Window;
import android.webkit.WebView;
import androidx.coordinatorlayout.widget.CoordinatorLayout;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import java.util.ArrayList;
import java.util.List;

public class MainActivity extends BridgeActivity {
    private static final String PREFS_NAME = "satupena_native_prefs";
    private static final String KEY_STARTUP_PERMS_PROMPTED = "startup_perms_prompted_v3";
    public static final String NOTIFICATION_CHANNEL_ID = "satupena_alerts";
    public static final String DOWNLOAD_CHANNEL_ID = "satupena_downloads";
    private static final int STARTUP_PERMS_REQUEST_CODE = 1042;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        registerPlugin(SatupenaNativePlugin.class);
        super.onCreate(savedInstanceState);

        setupEdgeToEdgeSystemBars();
        applySystemBarAppearance();
        ensureNotificationChannel();
        requestStartupPermissionsIfNeeded();
    }

    @Override
    public void onResume() {
        super.onResume();
        applySystemBarAppearance();
    }

    private void ensureNotificationChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return;
        }
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager == null) {
            return;
        }
        NotificationChannel channel = new NotificationChannel(
            NOTIFICATION_CHANNEL_ID,
            "Pemberitahuan Satupena",
            NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription(
            "Pengumuman resmi, jadwal kegiatan, sertifikat, dan status keanggotaan."
        );
        channel.enableLights(true);
        channel.setLightColor(ContextCompat.getColor(this, R.color.colorPrimary));
        channel.enableVibration(true);
        manager.createNotificationChannel(channel);

        NotificationChannel downloadChannel = new NotificationChannel(
            DOWNLOAD_CHANNEL_ID,
            "Unduhan Berkas",
            NotificationManager.IMPORTANCE_LOW
        );
        downloadChannel.setDescription(
            "Progres unduhan kartu anggota dan sertifikat digital."
        );
        downloadChannel.setShowBadge(false);
        manager.createNotificationChannel(downloadChannel);
    }

    private void requestStartupPermissionsIfNeeded() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        if (prefs.getBoolean(KEY_STARTUP_PERMS_PROMPTED, false)) {
            return;
        }

        List<String> needed = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
            needed.add(Manifest.permission.POST_NOTIFICATIONS);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_MEDIA_IMAGES)
                    != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.READ_MEDIA_IMAGES);
            }
        } else if (Build.VERSION.SDK_INT == Build.VERSION_CODES.Q) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_EXTERNAL_STORAGE)
                    != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.READ_EXTERNAL_STORAGE);
            }
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.WRITE_EXTERNAL_STORAGE)
                    != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.WRITE_EXTERNAL_STORAGE);
            }
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_EXTERNAL_STORAGE)
                    != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.READ_EXTERNAL_STORAGE);
            }
        } else {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.WRITE_EXTERNAL_STORAGE)
                    != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.WRITE_EXTERNAL_STORAGE);
            }
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_EXTERNAL_STORAGE)
                    != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.READ_EXTERNAL_STORAGE);
            }
        }
        if (getPackageName().endsWith(".admin")
                && ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA)
                    != PackageManager.PERMISSION_GRANTED) {
            needed.add(Manifest.permission.CAMERA);
        }

        if (needed.isEmpty()) {
            prefs.edit().putBoolean(KEY_STARTUP_PERMS_PROMPTED, true).apply();
            return;
        }

        prefs.edit().putBoolean(KEY_STARTUP_PERMS_PROMPTED, true).apply();
        final String[] permsArray = needed.toArray(new String[0]);
        Window window = getWindow();
        if (window != null) {
            window.getDecorView().postDelayed(
                () -> ActivityCompat.requestPermissions(
                    MainActivity.this,
                    permsArray,
                    STARTUP_PERMS_REQUEST_CODE
                ),
                650
            );
        }
    }

    @SuppressWarnings("deprecation")
    private void setupEdgeToEdgeSystemBars() {
        Window window = getWindow();
        if (window == null) {
            return;
        }

        int primaryColor = ContextCompat.getColor(this, R.color.colorPrimary);
        WindowCompat.setDecorFitsSystemWindows(window, false);
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.setStatusBarContrastEnforced(false);
            window.setNavigationBarContrastEnforced(false);
        }
        window.getDecorView().setBackgroundColor(Color.WHITE);

        if (getBridge() == null) {
            return;
        }
        final WebView webView = getBridge().getWebView();
        if (webView == null) {
            return;
        }
        ViewParent rawParent = webView.getParent();
        if (!(rawParent instanceof ViewGroup)) {
            return;
        }
        final ViewGroup parent = (ViewGroup) rawParent;

        final View topScrim = new View(this);
        topScrim.setBackgroundColor(primaryColor);
        final View bottomScrim = new View(this);
        bottomScrim.setBackgroundColor(Color.WHITE);

        if (parent instanceof CoordinatorLayout) {
            CoordinatorLayout.LayoutParams topParams =
                new CoordinatorLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0);
            topParams.gravity = Gravity.TOP;
            parent.addView(topScrim, topParams);

            CoordinatorLayout.LayoutParams bottomParams =
                new CoordinatorLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0);
            bottomParams.gravity = Gravity.BOTTOM;
            parent.addView(bottomScrim, bottomParams);
        }

        ViewCompat.setOnApplyWindowInsetsListener(parent, (v, insets) -> {
            Insets statusAndCutout = insets.getInsets(
                WindowInsetsCompat.Type.statusBars() | WindowInsetsCompat.Type.displayCutout()
            );
            Insets navBars = insets.getInsets(WindowInsetsCompat.Type.navigationBars());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            boolean keyboardVisible = insets.isVisible(WindowInsetsCompat.Type.ime());

            int topInset = statusAndCutout.top;
            int bottomInset = keyboardVisible ? Math.max(ime.bottom, navBars.bottom) : navBars.bottom;
            int leftInset = Math.max(statusAndCutout.left, navBars.left);
            int rightInset = Math.max(statusAndCutout.right, navBars.right);

            ViewGroup.LayoutParams topLp = topScrim.getLayoutParams();
            if (topLp != null && topLp.height != topInset) {
                topLp.height = topInset;
                topScrim.setLayoutParams(topLp);
            }

            int targetBottomScrim = keyboardVisible ? 0 : navBars.bottom;
            ViewGroup.LayoutParams bottomLp = bottomScrim.getLayoutParams();
            if (bottomLp != null && bottomLp.height != targetBottomScrim) {
                bottomLp.height = targetBottomScrim;
                bottomScrim.setLayoutParams(bottomLp);
            }

            ViewGroup.LayoutParams wvLp = webView.getLayoutParams();
            if (wvLp instanceof ViewGroup.MarginLayoutParams) {
                ViewGroup.MarginLayoutParams marginLp = (ViewGroup.MarginLayoutParams) wvLp;
                if (marginLp.leftMargin != leftInset
                        || marginLp.topMargin != topInset
                        || marginLp.rightMargin != rightInset
                        || marginLp.bottomMargin != bottomInset) {
                    marginLp.setMargins(leftInset, topInset, rightInset, bottomInset);
                    webView.setLayoutParams(marginLp);
                }
            }

            return new WindowInsetsCompat.Builder(insets)
                .setInsets(
                    WindowInsetsCompat.Type.statusBars()
                        | WindowInsetsCompat.Type.navigationBars()
                        | WindowInsetsCompat.Type.displayCutout(),
                    Insets.of(0, 0, 0, 0)
                )
                .setInsets(WindowInsetsCompat.Type.ime(), Insets.NONE)
                .build();
        });
        ViewCompat.requestApplyInsets(parent);
    }

    private void applySystemBarAppearance() {
        Window window = getWindow();
        if (window == null) {
            return;
        }
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(window, window.getDecorView());
        // Ikon putih di status bar biru; ikon gelap di navigation bar bawah putih
        controller.setAppearanceLightStatusBars(false);
        controller.setAppearanceLightNavigationBars(true);
    }
}
