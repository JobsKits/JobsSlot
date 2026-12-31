//
//  JobsWebKit.swift
//  JobsSlots
//
//  Created by Jobs on 2026年12月29日，星期二.
//

import UIKit
import WebKit

// 从 JobsSwiftDSL 的工厂保留本端需要的入口，避免依赖工作机上的源码路径。
extension UIWindow {
    static func make(
        windowScene: UIWindowScene,
        configure: (UIWindow) -> Void
    ) -> UIWindow {
        let window = UIWindow(windowScene: windowScene)
        configure(window)
        return window
    }
}

extension WKWebView {
    static func make(
        configuration: WKWebViewConfiguration,
        configure: (WKWebView) -> Void
    ) -> WKWebView {
        let webView = WKWebView(frame: .zero,
                                configuration: configuration)
        configure(webView)
        return webView
    }

    @discardableResult
    func byLoadFileURL(
        _ url: URL,
        allowingReadAccessTo directory: URL
    ) -> Self {
        loadFileURL(url,
                    allowingReadAccessTo: directory)
        return self
    }
}
