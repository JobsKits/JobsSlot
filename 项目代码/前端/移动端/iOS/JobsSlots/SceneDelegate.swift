//
//  SceneDelegate.swift
//  JobsSlots
//
//  Created by Jobs on 2026年12月29日，星期二.
//

import UIKit

final class SceneDelegate: UIResponder,
                           UIWindowSceneDelegate {
    var window: UIWindow?
    private lazy var cabinet = CabinetVC.jobsMake { _ in }

    func scene(
        _ scene: UIScene,
        willConnectTo session: UISceneSession,
        options connectionOptions: UIScene.ConnectionOptions
    ) {
        guard let windowScene = scene as? UIWindowScene else {
            return
        }

        window = UIWindow.make(windowScene: windowScene) {
            $0.rootViewController = self.cabinet
            $0.makeKeyAndVisible()
        }
    }

    func sceneWillResignActive(_ scene: UIScene) {
        cabinet.suspendPlayback(true)
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        cabinet.suspendPlayback(false)
    }
}
