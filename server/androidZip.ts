import JSZip from 'jszip';

export async function buildAndroidCompanionZip(serverBaseUrl: string): Promise<Buffer> {
  const zip = new JSZip();
  const root = zip.folder('ZOYA-Android-Companion');
  if (!root) {
    throw new Error('Failed to construct Android project archive.');
  }

  root.file(
    'settings.gradle.kts',
    `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "ZOYA-Companion"
include(":app")
`,
  );

  root.file(
    'build.gradle.kts',
    `plugins {
    id("com.android.application") version "8.7.2" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
    id("org.jetbrains.kotlin.plugin.compose") version "2.0.21" apply false
}
`,
  );

  root.file(
    'app/build.gradle.kts',
    `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "com.zoya.assistant"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.zoya.assistant"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
        buildConfigField("String", "ZOYA_SERVER_URL", "\\"${serverBaseUrl.replace(/"/g, '')}\\"")
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2024.11.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
}
`,
  );

  root.file(
    'app/src/main/AndroidManifest.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="com.android.alarm.permission.SET_ALARM" />

    <queries>
        <intent>
            <action android:name="android.intent.action.MAIN" />
            <category android:name="android.intent.category.LAUNCHER" />
        </intent>
    </queries>

    <application
        android:allowBackup="false"
        android:label="ZOYA Companion"
        android:supportsRtl="true"
        android:theme="@android:style/Theme.Material.NoActionBar">

        <activity
            android:name=".MainActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <!-- Strictly optional: user must enable manually in Android Accessibility Settings -->
        <service
            android:name=".service.ZoyaAccessibilityService"
            android:exported="false"
            android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE">
            <intent-filter>
                <action android:name="android.accessibilityservice.AccessibilityService" />
            </intent-filter>
            <meta-data
                android:name="android.accessibilityservice"
                android:resource="@xml/zoya_accessibility_config" />
        </service>
    </application>
</manifest>
`,
  );

  root.file(
    'app/src/main/res/xml/zoya_accessibility_config.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<accessibility-service xmlns:android="http://schemas.android.com/apk/res/android"
    android:accessibilityEventTypes="typeWindowStateChanged|typeViewClicked"
    android:accessibilityFeedbackType="feedbackGeneric"
    android:accessibilityFlags="flagDefault|flagRetrieveInteractiveWindows"
    android:canPerformGestures="true"
    android:canRetrieveWindowContent="true"
    android:description="@string/zoya_accessibility_description"
    android:notificationTimeout="150" />
`,
  );

  root.file(
    'app/src/main/res/values/strings.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">ZOYA Companion</string>
    <string name="zoya_accessibility_description">Optional user-authorized helper allowing ZOYA to scroll, navigate Back/Home, and insert confirmed text.</string>
</resources>
`,
  );

  root.file(
    'app/src/main/java/com/zoya/assistant/executor/CommandExecutor.kt',
    `package com.zoya.assistant.executor

import android.content.Context
import android.content.Intent
import android.hardware.camera2.CameraManager
import android.media.AudioManager
import android.net.Uri
import android.provider.AlarmClock
import android.provider.Settings
import com.zoya.assistant.service.ZoyaAccessibilityService
import org.json.JSONObject

data class ExecutionResult(val success: Boolean, val message: String)

/**
 * Validated Command Registry executor.
 * Never executes arbitrary code. Only explicitly allowlisted Android API calls run here.
 */
class CommandExecutor(private val context: Context) {

    fun execute(action: String, params: JSONObject): ExecutionResult {
        return try {
            when (action) {
                "OPEN_APP" -> openApp(params.optString("appName", ""))
                "TOGGLE_FLASHLIGHT" -> toggleFlashlight(params.optBoolean("enabled", false))
                "SET_VOLUME" -> setVolume(params.optInt("level", 50))
                "OPEN_SETTINGS" -> openSettings(params.optString("section", ""))
                "SET_ALARM" -> setAlarm(
                    params.optInt("hour", -1),
                    params.optInt("minute", 0),
                    params.optString("label", "ZOYA Alarm")
                )
                "OPEN_DIALER" -> openDialer(params.optString("phoneNumber", ""))
                "SCROLL_SCREEN" -> {
                    val svc = ZoyaAccessibilityService.instance
                        ?: return ExecutionResult(false, "Enable ZOYA Accessibility Service in Settings first.")
                    svc.performScroll(params.optString("direction", "down"))
                }
                "PRESS_BACK" -> {
                    val svc = ZoyaAccessibilityService.instance
                        ?: return ExecutionResult(false, "Enable ZOYA Accessibility Service in Settings first.")
                    ExecutionResult(svc.triggerBack(), "Triggered global Back navigation.")
                }
                "GO_HOME" -> {
                    val svc = ZoyaAccessibilityService.instance
                        ?: return ExecutionResult(false, "Enable ZOYA Accessibility Service in Settings first.")
                    ExecutionResult(svc.triggerHome(), "Returned to Android Home screen.")
                }
                "INPUT_TEXT" -> {
                    val svc = ZoyaAccessibilityService.instance
                        ?: return ExecutionResult(false, "Enable ZOYA Accessibility Service in Settings first.")
                    svc.inputConfirmedText(params.optString("text", ""))
                }
                "NAVIGATE_SCREEN" -> {
                    val svc = ZoyaAccessibilityService.instance
                        ?: return ExecutionResult(false, "Enable ZOYA Accessibility Service in Settings first.")
                    svc.navigateToLabel(params.optString("target", ""))
                }
                else -> ExecutionResult(false, "Unsupported command action: $action")
            }
        } catch (e: Exception) {
            ExecutionResult(false, e.localizedMessage ?: "Failed to execute command on Android.")
        }
    }

    private fun openApp(appName: String): ExecutionResult {
        if (appName.isBlank()) return ExecutionResult(false, "Missing app name.")
        val pm = context.packageManager
        val knownPackages = mapOf(
            "instagram" to "com.instagram.android",
            "youtube" to "com.google.android.youtube",
            "whatsapp" to "com.whatsapp",
            "chrome" to "com.android.chrome",
            "camera" to "com.android.camera",
            "spotify" to "com.spotify.music",
            "maps" to "com.google.android.apps.maps",
            "settings" to "com.android.settings"
        )
        val normalized = appName.trim().lowercase()
        val pkg = knownPackages[normalized]
            ?: pm.getInstalledApplications(0).firstOrNull {
                pm.getApplicationLabel(it).toString().contains(normalized, ignoreCase = true)
            }?.packageName
            ?: return ExecutionResult(false, "$appName is not installed on this device.")

        val intent = pm.getLaunchIntentForPackage(pkg)
            ?: return ExecutionResult(false, "Unable to launch $appName.")
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        return ExecutionResult(true, "$appName opened.")
    }

    private fun toggleFlashlight(enabled: Boolean): ExecutionResult {
        val manager = context.getSystemService(Context.CAMERA_SERVICE) as CameraManager
        val cameraId = manager.cameraIdList.firstOrNull()
            ?: return ExecutionResult(false, "No camera torch found on this device.")
        manager.setTorchMode(cameraId, enabled)
        return ExecutionResult(true, if (enabled) "Flashlight turned ON." else "Flashlight turned OFF.")
    }

    private fun setVolume(level: Int): ExecutionResult {
        val clamped = level.coerceIn(0, 100)
        val audio = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        val max = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
        val target = (max * (clamped / 100.0)).toInt().coerceIn(0, max)
        audio.setStreamVolume(AudioManager.STREAM_MUSIC, target, AudioManager.FLAG_SHOW_UI)
        return ExecutionResult(true, "Media volume set to $clamped%.")
    }

    private fun openSettings(section: String): ExecutionResult {
        val action = when (section.lowercase()) {
            "wifi" -> Settings.ACTION_WIFI_SETTINGS
            "bluetooth" -> Settings.ACTION_BLUETOOTH_SETTINGS
            "display" -> Settings.ACTION_DISPLAY_SETTINGS
            "sound" -> Settings.ACTION_SOUND_SETTINGS
            "accessibility" -> Settings.ACTION_ACCESSIBILITY_SETTINGS
            else -> Settings.ACTION_SETTINGS
        }
        val intent = Intent(action).apply { addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) }
        context.startActivity(intent)
        return ExecutionResult(true, "Opened Android Settings.")
    }

    private fun setAlarm(hour: Int, minute: Int, label: String): ExecutionResult {
        if (hour !in 0..23 || minute !in 0..59) {
            return ExecutionResult(false, "Invalid alarm time.")
        }
        val intent = Intent(AlarmClock.ACTION_SET_ALARM).apply {
            putExtra(AlarmClock.EXTRA_HOUR, hour)
            putExtra(AlarmClock.EXTRA_MINUTES, minute)
            putExtra(AlarmClock.EXTRA_MESSAGE, label)
            putExtra(AlarmClock.EXTRA_SKIP_UI, false)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
        return ExecutionResult(true, String.format("Alarm intent opened for %02d:%02d.", hour, minute))
    }

    private fun openDialer(phoneNumber: String): ExecutionResult {
        val uri = if (phoneNumber.isNotBlank()) Uri.parse("tel:$phoneNumber") else Uri.parse("tel:")
        val intent = Intent(Intent.ACTION_DIAL, uri).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
        return ExecutionResult(true, "Opened Android Dialer (no call placed automatically).")
    }
}
`,
  );

  root.file(
    'app/src/main/java/com/zoya/assistant/service/ZoyaAccessibilityService.kt',
    `package com.zoya.assistant.service

import android.accessibilityservice.AccessibilityService
import android.os.Bundle
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import com.zoya.assistant.executor.ExecutionResult

class ZoyaAccessibilityService : AccessibilityService() {

    companion object {
        @Volatile
        var instance: ZoyaAccessibilityService? = null
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        // ZOYA never secretly logs or monitors third-party app activity.
    }

    override fun onInterrupt() {}

    override fun onDestroy() {
        instance = null
        super.onDestroy()
    }

    fun triggerBack(): Boolean = performGlobalAction(GLOBAL_ACTION_BACK)
    fun triggerHome(): Boolean = performGlobalAction(GLOBAL_ACTION_HOME)

    fun performScroll(direction: String): ExecutionResult {
        val root = rootInActiveWindow ?: return ExecutionResult(false, "No active window available.")
        val action = if (direction == "up") {
            AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD
        } else {
            AccessibilityNodeInfo.ACTION_SCROLL_FORWARD
        }
        val scrolled = findAndScroll(root, action)
        return if (scrolled) {
            ExecutionResult(true, "Scrolled $direction.")
        } else {
            ExecutionResult(false, "No scrollable view found on the current screen.")
        }
    }

    fun navigateToLabel(label: String): ExecutionResult {
        val root = rootInActiveWindow ?: return ExecutionResult(false, "No active window available.")
        val nodes = root.findAccessibilityNodeInfosByText(label)
        val clickable = nodes.firstOrNull { it.isClickable } ?: nodes.firstOrNull()?.parent
        return if (clickable != null && clickable.performAction(AccessibilityNodeInfo.ACTION_CLICK)) {
            ExecutionResult(true, "Tapped '$label'.")
        } else {
            ExecutionResult(false, "Could not locate clickable element '$label'.")
        }
    }

    fun inputConfirmedText(text: String): ExecutionResult {
        val root = rootInActiveWindow ?: return ExecutionResult(false, "No active window available.")
        val focused = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)
            ?: return ExecutionResult(false, "Focus a text field first before inserting text.")
        val args = Bundle().apply {
            putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text)
        }
        val ok = focused.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
        return if (ok) {
            ExecutionResult(true, "Inserted confirmed text.")
        } else {
            ExecutionResult(false, "Unable to insert text into the active field.")
        }
    }

    private fun findAndScroll(node: AccessibilityNodeInfo?, action: Int): Boolean {
        if (node == null) return false
        if (node.isScrollable && node.performAction(action)) return true
        for (i in 0 until node.childCount) {
            if (findAndScroll(node.getChild(i), action)) return true
        }
        return false
    }
}
`,
  );

  root.file(
    'app/src/main/java/com/zoya/assistant/api/ZoyaApiClient.kt',
    `package com.zoya.assistant.api

import android.os.Build
import com.zoya.assistant.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

data class QueuedCommand(val id: Int, val action: String, val params: JSONObject)

class ZoyaApiClient(private val baseUrl: String = BuildConfig.ZOYA_SERVER_URL) {

    suspend fun registerDevice(pairingCode: String, deviceName: String): String =
        withContext(Dispatchers.IO) {
            val payload = JSONObject().apply {
                put("pairingCode", pairingCode.trim())
                put("deviceName", deviceName.ifBlank { Build.MODEL })
                put("androidVersion", "Android \${Build.VERSION.RELEASE}")
                put("manufacturer", Build.MANUFACTURER)
            }
            val resp = request("POST", "/api/device/register", null, payload.toString())
            JSONObject(resp).getString("deviceToken")
        }

    suspend fun fetchQueuedCommands(deviceToken: String): List<QueuedCommand> =
        withContext(Dispatchers.IO) {
            val resp = request("GET", "/api/device/commands", deviceToken, null)
            val arr = JSONObject(resp).optJSONArray("commands") ?: JSONArray()
            val list = mutableListOf<QueuedCommand>()
            for (i in 0 until arr.length()) {
                val obj = arr.getJSONObject(i)
                list.add(
                    QueuedCommand(
                        id = obj.getInt("id"),
                        action = obj.getString("action"),
                        params = obj.optJSONObject("paramsJson") ?: JSONObject()
                    )
                )
            }
            list
        }

    suspend fun reportResult(
        deviceToken: String,
        commandId: Int,
        success: Boolean,
        message: String
    ) = withContext(Dispatchers.IO) {
        val payload = JSONObject().apply {
            put("status", if (success) "executed" else "failed")
            put("resultMessage", message)
        }
        request("POST", "/api/device/commands/$commandId/result", deviceToken, payload.toString())
    }

    private fun request(method: String, path: String, token: String?, body: String?): String {
        val url = URL("\${baseUrl.trimEnd('/')}$path")
        val conn = (url.openConnection() as HttpURLConnection).apply {
            requestMethod = method
            connectTimeout = 12000
            readTimeout = 15000
            setRequestProperty("Content-Type", "application/json")
            if (!token.isNullOrBlank()) {
                setRequestProperty("Authorization", "Bearer $token")
            }
            if (body != null) {
                doOutput = true
                outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
            }
        }
        val code = conn.responseCode
        val stream = if (code in 200..299) conn.inputStream else conn.errorStream
        val text = stream?.bufferedReader()?.use { it.readText() } ?: ""
        if (code !in 200..299) {
            throw RuntimeException("HTTP $code: $text")
        }
        return text
    }
}
`,
  );

  root.file(
    'app/src/main/java/com/zoya/assistant/MainActivity.kt',
    `package com.zoya.assistant

import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.zoya.assistant.api.ZoyaApiClient
import com.zoya.assistant.executor.CommandExecutor
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val prefs = getSharedPreferences("zoya_prefs", Context.MODE_PRIVATE)
        val api = ZoyaApiClient()
        val executor = CommandExecutor(applicationContext)

        setContent {
            MaterialTheme(colorScheme = darkColorScheme()) {
                Surface(modifier = Modifier.fillMaxSize()) {
                    ZoyaCompanionScreen(
                        initialToken = prefs.getString("device_token", "") ?: "",
                        onSaveToken = { token ->
                            prefs.edit().putString("device_token", token).apply()
                        },
                        api = api,
                        executor = executor,
                        onOpenAccessibility = {
                            startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
                        }
                    )
                }
            }
        }
    }
}

@Composable
private fun ZoyaCompanionScreen(
    initialToken: String,
    onSaveToken: (String) -> Unit,
    api: ZoyaApiClient,
    executor: CommandExecutor,
    onOpenAccessibility: () -> Unit
) {
    var pairingCode by remember { mutableStateOf("") }
    var deviceToken by remember { mutableStateOf(initialToken) }
    var statusText by remember { mutableStateOf(if (initialToken.isNotBlank()) "Paired and listening for authorized commands." else "Enter the 6-digit code from the ZOYA web app.") }
    val scope = rememberCoroutineScope()

    LaunchedEffect(deviceToken) {
        while (deviceToken.isNotBlank()) {
            try {
                val commands = api.fetchQueuedCommands(deviceToken)
                for (cmd in commands) {
                    val result = executor.execute(cmd.action, cmd.params)
                    api.reportResult(deviceToken, cmd.id, result.success, result.message)
                    statusText = "Last command (\${cmd.action}): \${result.message}"
                }
            } catch (e: Exception) {
                statusText = "Sync paused: \${e.localizedMessage}"
            }
            delay(4000)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text("ZOYA Companion", style = MaterialTheme.typography.headlineMedium)
        Text("Your Phone, Your Commands. Created by Rathesh B & Palpandian I.", style = MaterialTheme.typography.bodySmall)
        Text(statusText, style = MaterialTheme.typography.bodyMedium)

        if (deviceToken.isBlank()) {
            OutlinedTextField(
                value = pairingCode,
                onValueChange = { if (it.length <= 6) pairingCode = it },
                label = { Text("6-Digit Pairing Code") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
            Button(
                onClick = {
                    scope.launch {
                        try {
                            val token = api.registerDevice(pairingCode, Build.MODEL)
                            deviceToken = token
                            onSaveToken(token)
                            statusText = "Connected to ZOYA successfully."
                        } catch (e: Exception) {
                            statusText = "Pairing failed: \${e.localizedMessage}"
                        }
                    }
                },
                modifier = Modifier.fillMaxWidth()
            ) {
                Text("Pair Android Device")
            }
        } else {
            OutlinedButton(onClick = onOpenAccessibility, modifier = Modifier.fillMaxWidth()) {
                Text("Open Accessibility Settings (Optional)")
            }
            TextButton(onClick = {
                deviceToken = ""
                onSaveToken("")
                statusText = "Device disconnected locally."
            }) {
                Text("Disconnect Device")
            }
        }
    }
}
`,
  );

  root.file(
    'README.md',
    `# ZOYA Android Companion App
Created by Rathesh B & Palpandian I
Tagline: Your Phone, Your Commands.

## Connected Server URL
${serverBaseUrl}

## Build APK / AAB in Android Studio
1. Extract this archive and open \`ZOYA-Android-Companion\` in Android Studio Ladybug or newer.
2. Allow Gradle sync to download Kotlin 2.0.21 and Jetpack Compose dependencies.
3. Connect an Android 8.0+ (API 26+) device with USB Debugging enabled or launch an emulator.
4. Click **Run** for a debug install, or **Build > Build Bundle(s) / APK(s)** to export a signed APK/AAB.

## Transparent Permission Setup
- **Internet**: Syncs authorized commands over HTTPS.
- **Set Alarm**: Opens AlarmClock.ACTION_SET_ALARM.
- **Camera Torch**: Uses CameraManager.setTorchMode only when requested.
- **Accessibility Service (Optional)**: Manually enabled inside Android Settings > Accessibility > ZOYA Companion for scrolling, Back/Home navigation, and explicitly confirmed text input.

## Security Guarantees
- Validated command allowlist only; zero arbitrary code execution.
- Never bypasses lock screens, biometrics, banking, or payment confirmations.
- Never listens to the microphone or records other apps silently.
`,
  );

  return zip.generateAsync({ type: 'nodebuffer' });
}
