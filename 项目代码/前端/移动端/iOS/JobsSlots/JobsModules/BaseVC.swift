//
//  BaseVC.swift
//  JobsSlots
//
//  Created by Jobs on 2026年12月29日，星期二.
//

import UIKit

class BaseVC: UIViewController {
    override var preferredStatusBarStyle: UIStatusBarStyle {
        return .lightContent
    }

    override func viewDidLoad() {
        super.viewDidLoad()

        view.backgroundColor = UIColor(red: 17 / 255,
                                       green: 14 / 255,
                                       blue: 23 / 255,
                                       alpha: 1)
    }
}
