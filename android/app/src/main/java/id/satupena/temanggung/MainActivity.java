package id.satupena.temanggung;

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
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        registerPlugin(SatupenaNativePlugin.class);
        super.onCreate(savedInstanceState);

        setupEdgeToEdgeSystemBars();
        applySystemBarAppearance();
    }

    @Override
    public void onResume() {
        super.onResume();
        applySystemBarAppearance();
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
