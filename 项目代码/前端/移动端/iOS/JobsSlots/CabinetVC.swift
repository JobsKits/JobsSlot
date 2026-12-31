//
//  CabinetVC.swift
//  JobsSlots
//
//  Created by Jobs on 2026年12月29日，星期二.
//

import UIKit
import WebKit

final class CabinetVC: BaseVC,
                       UIGestureRecognizerDelegate,
                       WKNavigationDelegate {
    private let entry = Bundle.main.url(forResource: "index",
                                        withExtension: "html",
                                        subdirectory: "Game")
    private lazy var browser: WKWebView = {
        let configuration = WKWebViewConfiguration.jobsMake {
            $0.websiteDataStore = .default()
            $0.allowsInlineMediaPlayback = true
            $0.mediaTypesRequiringUserActionForPlayback = []
        }
        return WKWebView.make(configuration: configuration) {
            $0.navigationDelegate = self
            $0.allowsBackForwardNavigationGestures = false
            $0.allowsLinkPreview = false
            $0.scrollView.contentInsetAdjustmentBehavior = .never
            $0.scrollView.bounces = false
            $0.isOpaque = false
        }
    }()
    private lazy var backGesture = UIPanGestureRecognizer.jobsMake {
        $0.delegate = self
        $0.maximumNumberOfTouches = 1
        $0.addTarget(self,
                     action: #selector(returnToLobby(_:)))
    }
    private lazy var retry = UIButton.jobsMake {
        let language = Locale.preferredLanguages.first ?? ""
        let text = language.hasPrefix("zh") ? "加载失败，轻点重试" : "Failed to load. Tap to retry"
        $0.setTitle(text,
                    for: .normal)
        $0.addTarget(self,
                     action: #selector(openLobby),
                     for: .touchUpInside)
        $0.isHidden = true
    }

    override func viewDidLoad() {
        super.viewDidLoad()

        view.addSubview(browser)
        view.addSubview(retry)
        view.addGestureRecognizer(backGesture)
        openLobby()
    }

    func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
        let delta = backGesture.translation(in: view)
        let start = backGesture.location(in: view).x - delta.x
        return start <= 32 && delta.x > abs(delta.y)
    }

    func gestureRecognizer(
        _ gestureRecognizer: UIGestureRecognizer,
        shouldRecognizeSimultaneouslyWith otherGestureRecognizer: UIGestureRecognizer
    ) -> Bool {
        return gestureRecognizer === backGesture
    }

    // 大厅与机台是同一份本地文档，左缘返回也应遵守派奖和锁格时的换机限制。
    @objc private func returnToLobby(_ gesture: UIPanGestureRecognizer) {
        guard gesture.state == .ended,
              gesture.translation(in: view).x > 60 else {
            return
        }

        browser.evaluateJavaScript("""
        if (document.querySelector('dialog[open]')) {
            document.querySelector('#close')?.click()
        } else {
            document.querySelector('[data-act="switch"]:enabled')?.click()
        }
        """)
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()

        browser.frame = view.safeAreaLayoutGuide.layoutFrame
        retry.frame = browser.frame
    }

    // 子资源也不允许访问网络。规则初始化失败时不加载网页。
    @objc private func openLobby() {
        retry.isHidden = true
        guard let entry else {
            retry.isHidden = false
            return
        }

        let rules = """
        [
            {"trigger":{"url-filter":"^https?://"},"action":{"type":"block"}},
            {"trigger":{"url-filter":"^wss?://"},"action":{"type":"block"}}
        ]
        """
        WKContentRuleListStore.default().compileContentRuleList(forIdentifier: "JobsSlotsOffline",
                                                               encodedContentRuleList: rules) { [weak self] list, _ in
            guard let self else {
                return
            }
            guard let list else {
                retry.isHidden = false
                return
            }

            let controller = browser.configuration.userContentController
            controller.removeAllContentRuleLists()
            controller.add(list)
            browser.byLoadFileURL(entry,
                                  allowingReadAccessTo: entry.deletingLastPathComponent())
        }
    }

    func suspendPlayback(_ suspended: Bool) {
        guard isViewLoaded else {
            return
        }

        if suspended {
            // 控制中心等短暂失焦不一定触发网页的 visibilitychange。
            browser.evaluateJavaScript("""
            document.querySelector('[data-act="auto"][aria-pressed="true"]')?.click()
            """)
        }
        browser.setAllMediaPlaybackSuspended(suspended)
    }

    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        // 保留本页的游戏哈希与系统返回手势，禁止新窗口、外链和其他文件。
        guard navigationAction.targetFrame?.isMainFrame == true,
              let url = navigationAction.request.url,
              url.isFileURL,
              url.host == entry?.host,
              url.standardizedFileURL.path == entry?.standardizedFileURL.path else {
            decisionHandler(.cancel)
            return
        }

        decisionHandler(.allow)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        openLobby()
    }

    func webView(
        _ webView: WKWebView,
        didFailProvisionalNavigation navigation: WKNavigation!,
        withError error: Error
    ) {
        retry.isHidden = (error as NSError).code == NSURLErrorCancelled
    }

    func webView(
        _ webView: WKWebView,
        didFail navigation: WKNavigation!,
        withError error: Error
    ) {
        retry.isHidden = (error as NSError).code == NSURLErrorCancelled
    }
}
