package com.jobs.slots

import android.annotation.SuppressLint
import android.content.pm.ApplicationInfo
import android.content.res.Configuration
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.addCallback
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader

private const val ENTRY = "https://appassets.androidplatform.net/game/index.html"

class GameActivity : ComponentActivity() {
    private lateinit var game: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val bars = SystemBarStyle.dark(getColor(R.color.cabinet))
        enableEdgeToEdge(statusBarStyle = bars, navigationBarStyle = bars)
        WebView.setWebContentsDebuggingEnabled(applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0)
        game = WebView(this).apply {
            setBackgroundColor(getColor(R.color.cabinet))
            webViewClient = OfflineClient()
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                allowFileAccess = false
                allowContentAccess = false
                blockNetworkLoads = true
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                mediaPlaybackRequiresUserGesture = false
            }
        }
        setContentView(game)
        ViewCompat.setOnApplyWindowInsetsListener(game) { view, insets ->
            val safe = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            val params = view.layoutParams as ViewGroup.MarginLayoutParams
            if (params.topMargin != safe.top || params.bottomMargin != safe.bottom ||
                params.leftMargin != safe.left || params.rightMargin != safe.right) {
                params.setMargins(safe.left, safe.top, safe.right, safe.bottom)
                view.layoutParams = params
            }
            WindowInsetsCompat.CONSUMED
        }
        onBackPressedDispatcher.addCallback(this) {
            // 弹窗不写浏览器历史，优先关闭它，再由页面路由恢复大厅和滚动位置。
            game.evaluateJavascript("(() => { const d = document.querySelector('dialog[open]'); d?.close(); return !!d; })()") { closed ->
                if (closed != "true" && !isFinishing && !isDestroyed) {
                    if (game.canGoBack()) game.goBack() else finish()
                }
            }
        }
        game.loadUrl(ENTRY)
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        game.setBackgroundColor(getColor(R.color.cabinet))
        game.requestApplyInsets()
    }

    override fun onPause() {
        // 隐藏文档触发 Web 端已有的停自动、停声音逻辑，保留当前盘面。
        game.visibility = View.INVISIBLE
        game.onPause()
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        game.onResume()
        game.visibility = View.VISIBLE
    }

    override fun onDestroy() {
        (game.parent as? ViewGroup)?.removeView(game)
        game.destroy()
        super.onDestroy()
    }

    private inner class OfflineClient : WebViewClient() {
        private val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/game/", WebViewAssetLoader.AssetsPathHandler(applicationContext))
            .build()

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            return request.url.toString().substringBefore('#') != ENTRY
        }

        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
            val url = request.url
            if (request.method == "GET" && url.scheme == "https" &&
                url.authority == WebViewAssetLoader.DEFAULT_DOMAIN && ".." !in url.pathSegments) {
                loader.shouldInterceptRequest(url)?.let { return it }
            }
            // 返回明确的拒绝响应，资源未命中也不回退到网络。
            return WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", emptyMap(), null)
        }
    }
}
