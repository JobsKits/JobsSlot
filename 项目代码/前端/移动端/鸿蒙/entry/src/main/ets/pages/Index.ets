import { webview } from '@kit.ArkWeb'
import { common } from '@kit.AbilityKit'

@Entry
@Component
struct Index {
  private browser: webview.WebviewController = new webview.WebviewController()
  private attached: boolean = false
  private visible: boolean = true
  private backing: boolean = false
  @State failed: boolean = false

  onPageShow(): void {
    this.visible = true
    this.syncPlayback()
  }

  onPageHide(): void {
    this.visible = false
    this.syncPlayback()
  }

  private syncPlayback(): void {
    if (!this.attached || this.failed) return
    try {
      this.browser.setAudioMuted(!this.visible)
      if (this.visible) {
        this.browser.onActive()
      } else {
        // 网页也监听 visibilitychange。只在自动状态仍亮起时停止，避免二次点击重启。
        this.browser.runJavaScript('document.querySelector(\'[data-act="auto"][aria-pressed="true"]\')?.click()')
          .catch(() => console.warn('Page not ready during suspend'))
        this.browser.onInactive()
      }
    } catch {
      console.warn('Web controller detached')
    }
  }

  onBackPress(): boolean {
    if (!this.attached || this.failed) return false
    if (!this.backing) this.handleBack()
    return true
  }

  private async handleBack(): Promise<void> {
    this.backing = true
    try {
      const closed = await this.browser.runJavaScript(
        '(() => { const panel = document.querySelector("dialog[open]"); panel?.close(); return !!panel })()')
      if (closed === 'true') return
      if (this.browser.accessBackward()) {
        this.browser.backward()
      } else {
        const host = this.getUIContext().getHostContext() as common.UIAbilityContext
        await host.moveAbilityToBackground()
      }
    } catch {
      this.failed = true
    } finally {
      this.backing = false
    }
  }

  build() {
    Stack() {
      if (this.failed) {
        Button($r('app.string.retry_load'))
          .fontColor($r('app.color.canvas'))
          .backgroundColor($r('app.color.retry'))
          .onClick(() => {
            this.attached = false
            this.browser = new webview.WebviewController()
            this.failed = false
          })
      } else {
        Web({ src: $rawfile('game/index.html'), controller: this.browser })
          .width('100%')
          .height('100%')
          .backgroundColor($r('app.color.canvas'))
          .javaScriptAccess(true)
          .domStorageAccess(true)
          .fileAccess(false)
          .blockNetwork(true)
          .mixedMode(MixedMode.None)
          .multiWindowAccess(false)
          .allowWindowOpenMethod(false)
          .geolocationAccess(false)
          .zoomAccess(false)
          .forceDarkAccess(false)
          .onControllerAttached(() => {
            this.attached = true
            this.syncPlayback()
          })
          .onOverrideUrlLoading(request => {
            const url = request.getRequestUrl().split('#')[0]
            return !request.isMainFrame() || url !== 'resource://rawfile/game/index.html'
          })
          .onErrorReceive(event => {
            if (event.request.isMainFrame()) this.failed = true
          })
          .onRenderExited(() => this.failed = true)
      }
    }
    .width('100%')
    .height('100%')
    .backgroundColor($r('app.color.canvas'))
  }
}
