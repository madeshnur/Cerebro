package com.cerebro.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.os.Build;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

@CapacitorPlugin(
    name = "Pedometer",
    permissions = {
        @Permission(
            alias = "activity",
            strings = { Manifest.permission.ACTIVITY_RECOGNITION }
        ),
        @Permission(
            alias = "notifications",
            strings = { Manifest.permission.POST_NOTIFICATIONS }
        ),
        @Permission(
            alias = "location",
            strings = { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }
        )
    }
)
public class PedometerPlugin extends Plugin {

    private StepDatabaseHelper dbHelper;

    @Override
    public void load() {
        dbHelper = new StepDatabaseHelper(getContext());
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("activity") != PermissionState.GRANTED || 
            getPermissionState("notifications") != PermissionState.GRANTED ||
            getPermissionState("location") != PermissionState.GRANTED) {
            requestPermissionForAliases(new String[]{"activity", "notifications", "location"}, call, "permissionCallback");
        } else {
            startServiceInternal(call);
        }
    }

    @PermissionCallback
    private void permissionCallback(PluginCall call) {
        if (getPermissionState("activity") == PermissionState.GRANTED && 
            getPermissionState("notifications") == PermissionState.GRANTED &&
            getPermissionState("location") == PermissionState.GRANTED) {
            startServiceInternal(call);
        } else {
            call.reject("Permissions are required to start the pedometer");
        }
    }

    private void startServiceInternal(PluginCall call) {
        Context context = getContext();
        Intent intent = new Intent(context, PedometerService.class);
        intent.setAction(PedometerService.ACTION_START);
        
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.startForegroundService(intent);
        } else {
            context.startService(intent);
        }
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        Context context = getContext();
        Intent intent = new Intent(context, PedometerService.class);
        intent.setAction(PedometerService.ACTION_STOP);
        context.startService(intent);
        call.resolve();
    }

    @PluginMethod
    public void getSteps(PluginCall call) {
        String date = call.getString("date"); // YYYY-MM-DD
        if (date == null) {
            call.reject("Date is required");
            return;
        }

        SQLiteDatabase db = dbHelper.getReadableDatabase();
        Cursor cursor = db.rawQuery("SELECT SUM(" + StepDatabaseHelper.COLUMN_STEPS + ") FROM " + 
                StepDatabaseHelper.TABLE_CHUNKS + " WHERE " + StepDatabaseHelper.COLUMN_DATE + " = ?", new String[]{date});
        
        int total = 0;
        if (cursor.moveToFirst()) {
            total = cursor.getInt(0);
        }
        cursor.close();

        // Add live steps if requesting today's data
        String today = new java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.getDefault()).format(new java.util.Date());
        if (date.equals(today)) {
            // Read live steps from SharedPreferences for robustness
            int liveSteps = getContext().getSharedPreferences("pedometer_prefs", Context.MODE_PRIVATE)
                    .getInt("live_steps", 0);
            total += liveSteps;
        }

        JSObject ret = new JSObject();
        ret.put("steps", total);
        call.resolve(ret);
    }

    @PluginMethod
    public void getChunks(PluginCall call) {
        String date = call.getString("date");
        if (date == null) {
            call.reject("Date is required");
            return;
        }

        SQLiteDatabase db = dbHelper.getReadableDatabase();
        Cursor cursor = db.query(StepDatabaseHelper.TABLE_CHUNKS, null, 
                StepDatabaseHelper.COLUMN_DATE + " = ?", new String[]{date}, null, null, StepDatabaseHelper.COLUMN_START_TIME + " ASC");

        JSONArray chunks = new JSONArray();
        while (cursor.moveToNext()) {
            try {
                JSONObject chunk = new JSONObject();
                chunk.put("id", cursor.getInt(cursor.getColumnIndexOrThrow(StepDatabaseHelper.COLUMN_ID)));
                chunk.put("startTime", cursor.getLong(cursor.getColumnIndexOrThrow(StepDatabaseHelper.COLUMN_START_TIME)));
                chunk.put("endTime", cursor.getLong(cursor.getColumnIndexOrThrow(StepDatabaseHelper.COLUMN_END_TIME)));
                chunk.put("steps", cursor.getInt(cursor.getColumnIndexOrThrow(StepDatabaseHelper.COLUMN_STEPS)));
                chunks.put(chunk);
            } catch (JSONException e) {
                e.printStackTrace();
            }
        }
        cursor.close();

        JSObject ret = new JSObject();
        ret.put("chunks", chunks);
        call.resolve(ret);
    }
    
    @PluginMethod
    public void deleteChunk(PluginCall call) {
        Integer id = call.getInt("id");
        if (id == null) {
            call.reject("ID is required");
            return;
        }
        
        SQLiteDatabase db = dbHelper.getWritableDatabase();
        db.delete(StepDatabaseHelper.TABLE_CHUNKS, StepDatabaseHelper.COLUMN_ID + " = ?", new String[]{String.valueOf(id)});
        call.resolve();
    }

    @PluginMethod
    public void updateChunk(PluginCall call) {
        Integer id = call.getInt("id");
        Integer steps = call.getInt("steps");
        
        if (id == null || steps == null) {
            call.reject("ID and Steps are required");
            return;
        }

        SQLiteDatabase db = dbHelper.getWritableDatabase();
        android.content.ContentValues values = new android.content.ContentValues();
        values.put(StepDatabaseHelper.COLUMN_STEPS, steps);
        
        db.update(StepDatabaseHelper.TABLE_CHUNKS, values, StepDatabaseHelper.COLUMN_ID + " = ?", new String[]{String.valueOf(id)});
        call.resolve();
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        boolean isRunning = isServiceRunning(PedometerService.class);
        JSObject ret = new JSObject();
        ret.put("isRunning", isRunning);
        call.resolve(ret);
    }

    @PluginMethod
    public void setSettings(PluginCall call) {
        Float height = call.getFloat("userHeight");
        Float sensitivity = call.getFloat("sensitivityMultiplier");

        android.content.SharedPreferences.Editor editor = getContext().getSharedPreferences("pedometer_prefs", Context.MODE_PRIVATE).edit();
        
        if (height != null) {
            editor.putFloat("user_height", height);
        }
        if (sensitivity != null) {
            editor.putFloat("sensitivity_multiplier", sensitivity);
        }
        editor.apply();

        // Notify Service to reload settings
        Context context = getContext();
        Intent intent = new Intent(context, PedometerService.class);
        intent.setAction(PedometerService.ACTION_UPDATE_SETTINGS);
        context.startService(intent);

        call.resolve();
    }

    private boolean isServiceRunning(Class<?> serviceClass) {
        android.app.ActivityManager manager = (android.app.ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
        if (manager != null) {
            for (android.app.ActivityManager.RunningServiceInfo service : manager.getRunningServices(Integer.MAX_VALUE)) {
                if (serviceClass.getName().equals(service.service.getClassName())) {
                    return true;
                }
            }
        }
        return false;
    }
}
