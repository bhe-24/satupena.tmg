package id.satupena.temanggung;

import android.graphics.Color;
import android.os.Bundle;
import android.view.Window;
import androidx.core.content.ContextCompat;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        registerPlugin(SatupenaNativePlugin.class);
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        if (window != null) {
            int primaryColor = ContextCompat.getColor(this, R.color.colorPrimary);
            window.getDecorView().setBackgroundColor(primaryColor);
            window.setStatusBarColor(primaryColor);
            window.setNavigationBarColor(Color.WHITE);
            WindowInsetsControllerCompat controller =
                new WindowInsetsControllerCompat(window, window.getDecorView());
            // Ikon putih di status bar biru; ikon gelap di navigation bar bawah putih
            controller.setAppearanceLightStatusBars(false);
            controller.setAppearanceLightNavigationBars(true);
        }
    }
}
