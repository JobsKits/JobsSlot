//
//  JobsSlotsUITests.swift
//  JobsSlotsUITests
//
//  Created by Jobs on 2026年12月29日，星期二.
//

import XCTest

final class JobsSlotsUITests: XCTestCase {
    @MainActor
    func testOfflineLobby() {
        continueAfterFailure = false
        let device = XCUIDevice.shared
        let previous = device.orientation
        device.orientation = .portrait
        defer {
            device.orientation = previous
        }

        let app = XCUIApplication()
        app.launch()
        let buttons = app.webViews.buttons
        let english = buttons["Gold Rail"]
        let chinese = buttons["金矿快车"]
        let game = buttons.matching(NSPredicate(format: "label IN %@",
                                                ["Gold Rail", "金矿快车"])).firstMatch
        XCTAssertTrue(game.waitForExistence(timeout: 20))

        let startingInEnglish = english.exists
        let original = startingInEnglish ? english : chinese
        let alternate = startingInEnglish ? chinese : english
        buttons[startingInEnglish ? "Switch language" : "切换语言"].tap()
        XCTAssertTrue(alternate.waitForExistence(timeout: 5))
        device.press(.home)
        app.activate()
        app.terminate()
        app.launch()
        XCTAssertTrue(alternate.waitForExistence(timeout: 15))

        buttons[startingInEnglish ? "切换语言" : "Switch language"].tap()
        XCTAssertTrue(original.waitForExistence(timeout: 5))
        original.tap()
        let spin = buttons[startingInEnglish ? "SPIN" : "旋转"]
        XCTAssertTrue(spin.waitForExistence(timeout: 10))
        checkLandscape(app,
                       spin: spin,
                       name: "金矿快车横屏")
        buttons[startingInEnglish ? "Games" : "切换机台"].tap()
        XCTAssertTrue(original.waitForExistence(timeout: 10))

        device.orientation = .portrait
        let jade = buttons[startingInEnglish ? "Jade Fortune" : "福寿玉盘"]
        XCTAssertTrue(jade.waitForExistence(timeout: 10))
        for _ in 0..<5 where !jade.isHittable {
            app.webViews.firstMatch.swipeUp()
        }
        jade.tap()
        XCTAssertTrue(spin.waitForExistence(timeout: 10))
        let multiplier = startingInEnglish ? "Bet multiplier ×" : "押分倍数 ×"
        for value in [1, 2, 3, 5] {
            let button = buttons[multiplier + String(value)]
            XCTAssertTrue(button.waitForExistence(timeout: 5))
            button.tap()
        }
        XCTAssertTrue(buttons[multiplier + "1"].waitForExistence(timeout: 5))
        let left = app.coordinate(withNormalizedOffset: CGVector(dx: 0.018,
                                                                 dy: 0.45))
        let right = app.coordinate(withNormalizedOffset: CGVector(dx: 0.91,
                                                                  dy: 0.45))
        left.press(forDuration: 0.1,
                   thenDragTo: right)
        XCTAssertTrue(jade.waitForExistence(timeout: 10))

        let moon = buttons[startingInEnglish ? "Moonlit Pack" : "月影狼谷"]
        XCTAssertTrue(moon.waitForExistence(timeout: 10))
        for _ in 0..<5 where !moon.isHittable {
            app.webViews.firstMatch.swipeUp()
        }
        moon.tap()
        XCTAssertTrue(spin.waitForExistence(timeout: 10))
        checkLandscape(app,
                       spin: spin,
                       name: "月影狼谷横屏")
        XCTAssertTrue(buttons[startingInEnglish ? "Games" : "切换机台"].isHittable)
        device.orientation = .portrait
        XCTAssertTrue(spin.isHittable)
    }

    @MainActor
    private func checkLandscape(
        _ app: XCUIApplication,
        spin: XCUIElement,
        name: String
    ) {
        XCUIDevice.shared.orientation = .landscapeLeft
        // 按键在系统转屏动画结束前已经可点击，待视图稳定后再留图。
        RunLoop.main.run(until: Date(timeIntervalSinceNow: 0.8))
        XCTAssertGreaterThan(app.frame.width,
                             app.frame.height)
        XCTAssertTrue(spin.isHittable)
        let photo = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        photo.name = name
        photo.lifetime = .keepAlways
        add(photo)
    }
}
