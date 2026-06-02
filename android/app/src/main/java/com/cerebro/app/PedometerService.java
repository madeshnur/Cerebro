package com.cerebro.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import androidx.core.app.NotificationCompat;
import com.google.android.gms.location.ActivityRecognition;
import com.google.android.gms.location.ActivityRecognitionResult;
import com.google.android.gms.location.DetectedActivity;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.List;

public class PedometerService extends Service implements SensorEventListener, LocationListener {

    public static final String ACTION_START = "com.cerebro.app.ACTION_START";
    public static final String ACTION_STOP = "com.cerebro.app.ACTION_STOP";
    public static final String ACTION_PAUSE = "com.cerebro.app.ACTION_PAUSE";
    public static final String ACTION_RESUME = "com.cerebro.app.ACTION_RESUME";
    public static final String ACTION_RESTART = "com.cerebro.app.ACTION_RESTART";
    public static final String ACTION_UPDATE_SETTINGS = "com.cerebro.app.ACTION_UPDATE_SETTINGS";
    public static final String ACTION_ACTIVITY_UPDATE = "com.cerebro.app.ACTION_ACTIVITY_UPDATE";
    
    private static final String CHANNEL_ID = "PedometerChannel";
    private static final int NOTIFICATION_ID = 1;

    private SensorManager sensorManager;
    private Sensor accelSensor;
    private Sensor stepDetectorSensor;
    private Sensor proximitySensor;
    private boolean hasStepDetector = false;
    
    private StepDatabaseHelper dbHelper;
    private boolean isPaused = false;
    private static boolean isServiceRunning = false;
    
    private LocationManager locationManager;
    
    // Inhibition Flags
    private boolean isVehicleActivity = false; 
    private boolean isSpeeding = false;        
    private long lastHighSpeedTime = 0;
    private static final float MAX_WALKING_SPEED = 5.5f; 
    private static final long SPEEDING_COOLDOWN_MS = 120000; 

    // Smart Battery Saver
    private boolean isStationaryLongTerm = false;
    private long lastMovementTime = 0;
    private static final long STATIONARY_TIMEOUT_MS = 300000; // 5 mins

    // Proximity / Pocket Detection
    private boolean isPocketDetected = false;
    private float proximityMaxRange = 5.0f;

    // User Settings
    private float userHeight = 170.0f; // cm, default
    private float sensitivityMultiplier = 1.0f; // 1.0 = normal, 0.5 = low, 1.5 = high

    // Activity Recognition
    private PendingIntent activityRecognitionPendingIntent;
    private BroadcastReceiver activityReceiver;
    private String currentActivity = "Unknown";

    // Tracking variables
    private static int currentChunkSteps = 0;
    private long currentChunkStartTime = 0;

    // --- Fallback Algorithm State ---
    private static final int ACCEL_RING_SIZE = 50;
    private float[] accelRingX = new float[ACCEL_RING_SIZE];
    private int accelRingCounter = 0;
    private float[] gravity = new float[3];
    
    private long lastStepTimeNs = 0;
    private long lastStepTime = 0;
    private static final long MIN_STEP_DELAY_NS = 250000000; // 250ms
    private static final long MAX_STATIONARY_DELAY = 60000; // 1 min

    private BroadcastReceiver timeReceiver;

    public static int getLiveSteps() {
        return currentChunkSteps;
    }

    public static boolean isRunning() {
        return isServiceRunning;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        loadSettings();
        sensorManager = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
        if (sensorManager != null) {
            stepDetectorSensor = sensorManager.getDefaultSensor(Sensor.TYPE_STEP_DETECTOR);
            proximitySensor = sensorManager.getDefaultSensor(Sensor.TYPE_PROXIMITY);
            if (proximitySensor != null) {
                proximityMaxRange = proximitySensor.getMaximumRange();
            }

            if (stepDetectorSensor != null) {
                hasStepDetector = true;
            } else {
                accelSensor = sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
            }
        }
        
        locationManager = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
        dbHelper = new StepDatabaseHelper(this);
        createNotificationChannel();
        setupTimeReceiver();
        setupActivityReceiver();
    }

    private void loadSettings() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        userHeight = prefs.getFloat("user_height", 170.0f);
        sensitivityMultiplier = prefs.getFloat("sensitivity_multiplier", 1.0f);
    }

    private void setupTimeReceiver() {
        timeReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                checkDateChange();
            }
        };
        IntentFilter filter = new IntentFilter();
        filter.addAction(Intent.ACTION_TIME_TICK);
        filter.addAction(Intent.ACTION_DATE_CHANGED);
        filter.addAction(Intent.ACTION_TIME_CHANGED);
        
        if (Build.VERSION.SDK_INT >= 34) {
            registerReceiver(timeReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(timeReceiver, filter);
        }
    }

    private void setupActivityReceiver() {
        activityReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (ActivityRecognitionResult.hasResult(intent)) {
                    ActivityRecognitionResult result = ActivityRecognitionResult.extractResult(intent);
                    handleActivityUpdate(result);
                }
            }
        };
        if (Build.VERSION.SDK_INT >= 34) {
            registerReceiver(activityReceiver, new IntentFilter(ACTION_ACTIVITY_UPDATE), Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(activityReceiver, new IntentFilter(ACTION_ACTIVITY_UPDATE));
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null) {
            String action = intent.getAction();
            if (ACTION_START.equals(action)) {
                startTracking();
            } else if (ACTION_STOP.equals(action)) {
                stopTracking();
            } else if (ACTION_PAUSE.equals(action)) {
                pauseTracking();
            } else if (ACTION_RESUME.equals(action)) {
                resumeTracking();
            } else if (ACTION_RESTART.equals(action)) {
                stopTracking();
                startTracking();
            } else if (ACTION_UPDATE_SETTINGS.equals(action)) {
                loadSettings();
                updateNotification(null);
            }
        } else {
            startTracking();
        }
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        saveCurrentChunk();
        isServiceRunning = false;
        stopActivityRecognition();
        super.onDestroy();
        if (timeReceiver != null) unregisterReceiver(timeReceiver);
        if (activityReceiver != null) unregisterReceiver(activityReceiver);
    }

    private static final String PREFS_NAME = "pedometer_prefs";
    private static final String PREF_IS_RUNNING = "is_running";
    private static final String PREF_LIVE_STEPS = "live_steps";

    private void startTracking() {
        if (isServiceRunning) return;
        isServiceRunning = true;
        isPaused = false;
        isVehicleActivity = false;
        isSpeeding = false;
        lastMovementTime = System.currentTimeMillis();
        saveServiceState(true);

        // Reset all accelerometer algorithm state variables to prevent stuck states
        isAboveThreshold = false;
        gravity[0] = 0.0f;
        gravity[1] = 0.0f;
        gravity[2] = 0.0f;
        accelRingCounter = 0;
        for (int i = 0; i < ACCEL_RING_SIZE; i++) {
            accelRingX[i] = 0.0f;
        }
        lastStepTimeNs = 0;
        lastStepTime = 0;
        isStationaryLongTerm = false;
        isPocketDetected = false;

        // 1. Register Sensors
        if (hasStepDetector) {
            sensorManager.registerListener(this, stepDetectorSensor, SensorManager.SENSOR_DELAY_NORMAL);
        } else if (accelSensor != null) {
            sensorManager.registerListener(this, accelSensor, SensorManager.SENSOR_DELAY_GAME);
        }
        
        if (proximitySensor != null) {
            sensorManager.registerListener(this, proximitySensor, SensorManager.SENSOR_DELAY_NORMAL);
        }
        
        // 2. Register Location
        startLocationUpdates();

        // 3. Start Activity Recognition
        startActivityRecognition();

        startNewChunk();
        startForeground(NOTIFICATION_ID, getNotification("Active"));
    }

    private void startLocationUpdates() {
        if (locationManager != null) {
            try {
                locationManager.requestLocationUpdates(LocationManager.GPS_PROVIDER, 30000, 20, this);
            } catch (SecurityException e) {
                e.printStackTrace();
            }
        }
    }

    private void stopLocationUpdates() {
        if (locationManager != null) {
            locationManager.removeUpdates(this);
        }
    }

    private void stopTracking() {
        saveCurrentChunk();
        isServiceRunning = false;
        isPaused = false;
        saveServiceState(false);

        if (sensorManager != null) sensorManager.unregisterListener(this);
        stopLocationUpdates();
        stopActivityRecognition();
        
        stopForeground(true);
        stopSelf();
    }

    private void pauseTracking() {
        if (!isServiceRunning || isPaused) return;
        isPaused = true;
        saveCurrentChunk();
        updateNotification("Paused");
    }

    private void resumeTracking() {
        if (!isServiceRunning || !isPaused) return;
        isPaused = false;
        startNewChunk();
        updateNotification("Active");
    }

    private void startActivityRecognition() {
        Intent intent = new Intent(ACTION_ACTIVITY_UPDATE);
        activityRecognitionPendingIntent = PendingIntent.getBroadcast(this, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        
        try {
            ActivityRecognition.getClient(this)
                .requestActivityUpdates(30000, activityRecognitionPendingIntent); 
        } catch (SecurityException e) {
            e.printStackTrace();
        }
    }

    private void stopActivityRecognition() {
        if (activityRecognitionPendingIntent != null) {
            ActivityRecognition.getClient(this)
                .removeActivityUpdates(activityRecognitionPendingIntent);
        }
    }

    private void handleActivityUpdate(ActivityRecognitionResult result) {
        DetectedActivity mostProbableActivity = result.getMostProbableActivity();
        int confidence = mostProbableActivity.getConfidence();
        int type = mostProbableActivity.getType();
        
        String activityName = "Unknown";
        boolean isVehicle = false;

        switch (type) {
            case DetectedActivity.IN_VEHICLE:
                activityName = "Driving";
                isVehicle = true;
                break;
            case DetectedActivity.ON_BICYCLE:
                activityName = "Cycling";
                isVehicle = true;
                break;
            case DetectedActivity.WALKING:
            case DetectedActivity.ON_FOOT:
                activityName = "Walking";
                isVehicle = false;
                break;
            case DetectedActivity.RUNNING:
                activityName = "Running";
                isVehicle = false;
                break;
            case DetectedActivity.STILL:
                activityName = "Still";
                isVehicle = false; 
                break;
        }

        // Improved activity detection with asymmetric confidence thresholds:
        // - High confidence (75%+) required to SET vehicle flag (prevent false positives)
        // - Moderate confidence (60%+) required to CLEAR vehicle flag (better responsiveness)
        // - Lower confidence (50%+) to update activity name for UI
        if (isVehicle) {
            // Require higher confidence (75%) for vehicle/bike detection to prevent false positives
            if (confidence > 75) {
                currentActivity = activityName;
                isVehicleActivity = true;
                updateNotification(null);
            }
        } else {
            // Update activity name with 50%+ confidence
            if (confidence > 50) {
                currentActivity = activityName;
                updateNotification(null);
            }
            // Clear vehicle flag with 60%+ confidence (lower than setting for better responsiveness)
            // This ensures we resume step counting quickly after leaving a vehicle
            if (confidence > 60) {
                isVehicleActivity = false;
            }
        }
    }

    private void startNewChunk() {
        currentChunkSteps = 0;
        saveLiveSteps(0);
        currentChunkStartTime = System.currentTimeMillis();
    }

    private static final long MERGE_THRESHOLD_MS = 300000; // 5 minutes

    private void saveCurrentChunk() {
        if (currentChunkSteps > 0) {
            SQLiteDatabase db = dbHelper.getWritableDatabase();
            String today = getTodayDate();

            // Check last chunk
            Cursor cursor = db.query(StepDatabaseHelper.TABLE_CHUNKS, 
                new String[]{StepDatabaseHelper.COLUMN_ID, StepDatabaseHelper.COLUMN_END_TIME, StepDatabaseHelper.COLUMN_STEPS}, 
                StepDatabaseHelper.COLUMN_DATE + " = ?", 
                new String[]{today}, 
                null, null, 
                StepDatabaseHelper.COLUMN_END_TIME + " DESC", "1");

            boolean merged = false;
            if (cursor.moveToFirst()) {
                long lastId = cursor.getLong(0);
                long lastEndTime = cursor.getLong(1);
                int lastSteps = cursor.getInt(2);

                if (currentChunkStartTime - lastEndTime < MERGE_THRESHOLD_MS) {
                    // Merge
                    ContentValues values = new ContentValues();
                    values.put(StepDatabaseHelper.COLUMN_END_TIME, System.currentTimeMillis());
                    values.put(StepDatabaseHelper.COLUMN_STEPS, lastSteps + currentChunkSteps);
                    db.update(StepDatabaseHelper.TABLE_CHUNKS, values, StepDatabaseHelper.COLUMN_ID + " = ?", new String[]{String.valueOf(lastId)});
                    merged = true;
                }
            }
            cursor.close();

            if (!merged) {
                ContentValues values = new ContentValues();
                values.put(StepDatabaseHelper.COLUMN_START_TIME, currentChunkStartTime);
                values.put(StepDatabaseHelper.COLUMN_END_TIME, System.currentTimeMillis());
                values.put(StepDatabaseHelper.COLUMN_STEPS, currentChunkSteps);
                values.put(StepDatabaseHelper.COLUMN_DATE, today);
                db.insert(StepDatabaseHelper.TABLE_CHUNKS, null, values);
            }

            currentChunkSteps = 0;
            saveLiveSteps(0);
        }
    }

    private void incrementSteps(int amount) {
        currentChunkSteps += amount;
        saveLiveSteps(currentChunkSteps);
        lastMovementTime = System.currentTimeMillis();
        
        // If we were in stationary mode, wake up GPS
        if (isStationaryLongTerm) {
            isStationaryLongTerm = false;
            startLocationUpdates();
        }
        
        updateNotification(null); 
    }

    private void saveServiceState(boolean isRunning) {
        getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putBoolean(PREF_IS_RUNNING, isRunning)
                .commit();
    }

    private void saveLiveSteps(int steps) {
        getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putInt(PREF_LIVE_STEPS, steps)
                .commit();
    }

    private int getTodaySteps() {
        int total = currentChunkSteps;
        SQLiteDatabase db = dbHelper.getReadableDatabase();
        String today = getTodayDate();
        Cursor cursor = db.rawQuery("SELECT SUM(" + StepDatabaseHelper.COLUMN_STEPS + ") FROM " +
                StepDatabaseHelper.TABLE_CHUNKS + " WHERE " + StepDatabaseHelper.COLUMN_DATE + " = ?", new String[]{today});

        if (cursor.moveToFirst()) {
            total += cursor.getInt(0);
        }
        cursor.close();
        return total;
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (isPaused || isVehicleActivity || isSpeeding) return;

        if (event.sensor.getType() == Sensor.TYPE_PROXIMITY) {
            // Check if pocket detected (near 0 distance, typically < 2cm means in pocket)
            // proximityMaxRange is usually 5cm, so we use a more reasonable threshold
            float proximityThreshold = Math.min(2.0f, proximityMaxRange * 0.4f);
            isPocketDetected = event.values[0] < proximityThreshold;
            return;
        }

        // Smart Battery Saver Check
        if (System.currentTimeMillis() - lastMovementTime > STATIONARY_TIMEOUT_MS) {
            if (!isStationaryLongTerm) {
                isStationaryLongTerm = true;
                stopLocationUpdates(); // Save battery
            }
        }

        if (event.sensor.getType() == Sensor.TYPE_STEP_DETECTOR) {
            long timeNs = System.nanoTime();
            if (timeNs - lastStepTimeNs > MIN_STEP_DELAY_NS) {
                lastStepTimeNs = timeNs;
                incrementSteps(1);
                
                if (System.currentTimeMillis() - lastStepTime > MAX_STATIONARY_DELAY) {
                    saveCurrentChunk();
                    startNewChunk();
                }
                lastStepTime = System.currentTimeMillis();
            }
        } else if (event.sensor.getType() == Sensor.TYPE_ACCELEROMETER) {
            processAccelerometer(event);
        }
    }

    // --- Advanced Fallback Algorithm ---
    private void processAccelerometer(SensorEvent event) {
        final float alpha = 0.8f;
        
        // Initialize gravity filter with first reading if not already initialized
        if (gravity[0] == 0.0f && gravity[1] == 0.0f && gravity[2] == 0.0f) {
            gravity[0] = event.values[0];
            gravity[1] = event.values[1];
            gravity[2] = event.values[2];
            return; // Skip first reading to initialize filter
        }
        
        gravity[0] = alpha * gravity[0] + (1 - alpha) * event.values[0];
        gravity[1] = alpha * gravity[1] + (1 - alpha) * event.values[1];
        gravity[2] = alpha * gravity[2] + (1 - alpha) * event.values[2];

        float x = event.values[0] - gravity[0];
        float y = event.values[1] - gravity[1];
        float z = event.values[2] - gravity[2];

        float currentAccel = (float) Math.sqrt(x*x + y*y + z*z);

        accelRingCounter++;
        accelRingX[accelRingCounter % ACCEL_RING_SIZE] = currentAccel;
        
        // Need at least 10 samples before calculating threshold to avoid false positives
        if (accelRingCounter < 10) {
            return;
        }
        
        float min = Float.MAX_VALUE;
        float max = Float.MIN_VALUE;
        for (float val : accelRingX) {
            if (val < min) min = val;
            if (val > max) max = val;
        }
        
        // Calculate dynamic threshold from min/max range
        float dynamicThreshold = (max + min) / 2;
        
        // Apply Manual Sensitivity
        dynamicThreshold *= sensitivityMultiplier;

        // Apply Pocket Correction (Increase threshold if in pocket to avoid friction noise)
        if (isPocketDetected) {
            dynamicThreshold *= 1.2f; 
        }

        // Clamp threshold to reasonable bounds
        if (dynamicThreshold < 2.0f) dynamicThreshold = 2.0f; 
        if (dynamicThreshold > 8.0f) dynamicThreshold = 8.0f;

        // Peak detection: Step is detected when acceleration crosses below threshold
        // This detects the "foot down" moment in the step cycle
        if (currentAccel > dynamicThreshold && !isAboveThreshold) {
            isAboveThreshold = true;
        } else if (currentAccel < dynamicThreshold && isAboveThreshold) {
            isAboveThreshold = false;
            long timeNs = System.nanoTime();
            // Enforce minimum time between steps to prevent false positives from vibrations
            if (timeNs - lastStepTimeNs > MIN_STEP_DELAY_NS) {
                lastStepTimeNs = timeNs;
                incrementSteps(1);
                
                if (System.currentTimeMillis() - lastStepTime > MAX_STATIONARY_DELAY) {
                    saveCurrentChunk();
                    startNewChunk();
                }
                lastStepTime = System.currentTimeMillis();
            }
        }
    }
    private boolean isAboveThreshold = false;


    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {}

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onLocationChanged(Location location) {
        if (location != null && location.hasSpeed()) {
            float speed = location.getSpeed(); // m/s
            
            // Enhanced bike/vehicle detection: Use speed + shorter cooldown for better responsiveness
            // MAX_WALKING_SPEED is 5.5 m/s (~20 km/h), which is reasonable for running but too fast for walking
            if (speed > MAX_WALKING_SPEED) {
                isSpeeding = true;
                lastHighSpeedTime = System.currentTimeMillis();
                updateNotification("Moving too fast");
            } else {
                // Clear speeding flag after a shorter cooldown if speed drops below threshold
                // This prevents false positives from GPS noise while being more responsive
                if (isSpeeding) {
                    long timeSinceHighSpeed = System.currentTimeMillis() - lastHighSpeedTime;
                    // Use shorter cooldown (60s instead of 120s) for better responsiveness
                    if (timeSinceHighSpeed > 60000) {
                        isSpeeding = false;
                        updateNotification("Active");
                    }
                }
            }
        }
    }

    @Override
    public void onStatusChanged(String provider, int status, Bundle extras) {}
    @Override
    public void onProviderEnabled(String provider) {}
    @Override
    public void onProviderDisabled(String provider) {}

    private void checkDateChange() {
        saveCurrentChunk();
        startNewChunk();
    }

    private String getTodayDate() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.getDefault()).format(new Date());
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel serviceChannel = new NotificationChannel(
                    CHANNEL_ID,
                    "Pedometer Service Channel",
                    NotificationManager.IMPORTANCE_LOW
            );
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(serviceChannel);
            }
        }
    }

    private Notification getNotification(String status) {
        Intent notificationIntent = new Intent(this, MainActivity.class);
        PendingIntent pendingIntent = PendingIntent.getActivity(this, 0, notificationIntent, PendingIntent.FLAG_IMMUTABLE);

        Intent pauseIntent = new Intent(this, PedometerService.class);
        pauseIntent.setAction(ACTION_PAUSE);
        PendingIntent pPauseIntent = PendingIntent.getService(this, 0, pauseIntent, PendingIntent.FLAG_IMMUTABLE);

        Intent resumeIntent = new Intent(this, PedometerService.class);
        resumeIntent.setAction(ACTION_RESUME);
        PendingIntent pResumeIntent = PendingIntent.getService(this, 0, resumeIntent, PendingIntent.FLAG_IMMUTABLE);

        Intent restartIntent = new Intent(this, PedometerService.class);
        restartIntent.setAction(ACTION_RESTART);
        PendingIntent pRestartIntent = PendingIntent.getService(this, 0, restartIntent, PendingIntent.FLAG_IMMUTABLE);

        int steps = getTodaySteps();
        
        // Calculate Distance based on Height
        // Step Length (cm) = Height (cm) * 0.415
        float stepLengthCm = userHeight * 0.415f;
        float distanceKm = (steps * stepLengthCm) / 100000.0f;
        
        double calories = steps * 0.04; 
        int goal = 10000;

        String displayStatus = status;
        if (isVehicleActivity) displayStatus = "Driving/Cycling";
        else if (isSpeeding) displayStatus = "Moving too fast";
        else if (isPaused) displayStatus = "Paused";
        else if (status == null || status.equals("Active")) displayStatus = "Active";

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setContentTitle("Pedometer • " + displayStatus)
                .setContentText(String.format(Locale.getDefault(), "👟 %d   📏 %.2f km", steps, distanceKm))
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentIntent(pendingIntent)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setProgress(goal, steps, false);

        if (isPaused) {
            builder.addAction(android.R.drawable.ic_media_play, "Resume", pResumeIntent);
        } else {
            builder.addAction(android.R.drawable.ic_media_pause, "Pause", pPauseIntent);
        }
        
        builder.addAction(android.R.drawable.ic_menu_rotate, "Restart", pRestartIntent);

        return builder.build();
    }

    private void updateNotification(String status) {
        Notification notification = getNotification(status);
        NotificationManager mNotificationManager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (mNotificationManager != null) {
            mNotificationManager.notify(NOTIFICATION_ID, notification);
        }
    }
}
