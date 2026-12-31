plugins {
    id("com.android.application") version "9.3.1"
}

// 只同步运行时文件，避免旧机台资源在增量构建时残留。
abstract class StageWeb : DefaultTask() {
    @get:InputDirectory
    @get:PathSensitive(PathSensitivity.RELATIVE)
    abstract val source: DirectoryProperty
    @get:OutputDirectory
    abstract val output: DirectoryProperty
    @get:Inject
    abstract val files: FileSystemOperations

    @TaskAction
    fun copyGame() {
        check(source.file("index.html").get().asFile.isFile)
        files.sync {
            from(source) {
                include("index.html", "*.js", "*.css", "Assets/**")
                exclude("**/.*", "**/.*/**")
            }
            into(output)
        }
    }
}

android {
    namespace = "com.jobs.slots"
    compileSdk = 37

    defaultConfig {
        applicationId = "com.jobs.slots"
        minSdk = 26
        targetSdk = 37
        versionCode = 1
        versionName = "1.0"
    }

    buildTypes {
        debug { applicationIdSuffix = ".debug" }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

androidComponents.onVariants { variant ->
    val stage = tasks.register<StageWeb>("stage${variant.name.replaceFirstChar(Char::uppercaseChar)}Web") {
        source.set(layout.projectDirectory.dir("../../Web端/JavaScript"))
    }
    variant.sources.assets?.addGeneratedSourceDirectory(stage, StageWeb::output)
}

dependencies {
    implementation("androidx.activity:activity:1.12.4")
    implementation("androidx.webkit:webkit:1.15.0")
}
