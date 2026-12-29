import UIKit
import Capacitor
import WebKit

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = ReaderViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

/// Shows the live site, with the gestures people expect from an iPhone app.
class ReaderViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        guard let webView = webView else { return }
        webView.allowsBackForwardNavigationGestures = true

        let refresh = UIRefreshControl()
        refresh.addTarget(self, action: #selector(reload(_:)), for: .valueChanged)
        webView.scrollView.refreshControl = refresh
        webView.scrollView.bounces = true

        webView.configuration.userContentController.addUserScript(
            WKUserScript(source: Self.saveWithShareSheet, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    @objc private func reload(_ sender: UIRefreshControl) {
        // After a failed load the current page is the offline one, so go back to the site instead of reloading it.
        if let webView = webView, webView.url?.scheme == "https" {
            webView.reload()
        } else if let site = bridge?.config.serverURL {
            webView?.load(URLRequest(url: site))
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) { sender.endRefreshing() }
    }

    /// The site saves files by clicking a link to a blob, which an app's web view ignores. This opens the
    /// share sheet with the same file, so "Save to Files" works for the journal and profile downloads.
    private static let saveWithShareSheet = """
    (() => {
      const click = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () {
        if (!this.download || !this.href.startsWith('blob:') || !navigator.share) return click.call(this);
        const name = this.download;
        fetch(this.href).then((r) => r.blob())
          .then((b) => navigator.share({ files: [new File([b], name, { type: b.type })] }))
          .catch((e) => { if (e.name !== 'AbortError') console.error('Could not save the file', e); });
      };
    })();
    """
}
