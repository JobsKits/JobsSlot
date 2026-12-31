//
//  AppDelegate.swift
//  JobsSlots
//
//  Created by Jobs on 2026年12月29日，星期二.
//

import UIKit

@main
final class AppDelegate: UIResponder,
                         UIApplicationDelegate {
    func application(
        _ application: UIApplication,
        configurationForConnecting session: UISceneSession,
        options: UIScene.ConnectionOptions
    ) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: nil,
                                                 sessionRole: session.role)
        configuration.delegateClass = SceneDelegate.self
        return configuration
    }
}
