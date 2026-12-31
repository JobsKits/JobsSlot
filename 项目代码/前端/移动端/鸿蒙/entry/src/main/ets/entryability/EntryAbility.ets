import { UIAbility } from '@kit.AbilityKit'
import { window } from '@kit.ArkUI'

export default class EntryAbility extends UIAbility {
  async onWindowStageCreate(stage: window.WindowStage): Promise<void> {
    try {
      await stage.getMainWindowSync().setWindowLayoutFullScreen(false)
    } catch {
      console.warn('Cannot set non-immersive layout')
    }
    try {
      await stage.loadContent('pages/Index')
    } catch {
      console.error('Cannot open the game lobby')
    }
  }
}
