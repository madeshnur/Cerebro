package com.cerebro.app;

import android.content.Context;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;

public class StepDatabaseHelper extends SQLiteOpenHelper {
    private static final String DATABASE_NAME = "cerebro_steps.db";
    private static final int DATABASE_VERSION = 1;

    public static final String TABLE_CHUNKS = "step_chunks";
    public static final String COLUMN_ID = "_id";
    public static final String COLUMN_START_TIME = "start_time";
    public static final String COLUMN_END_TIME = "end_time";
    public static final String COLUMN_STEPS = "steps";
    public static final String COLUMN_DATE = "date"; // Format YYYY-MM-DD

    private static final String TABLE_CREATE =
            "CREATE TABLE " + TABLE_CHUNKS + " (" +
            COLUMN_ID + " INTEGER PRIMARY KEY AUTOINCREMENT, " +
            COLUMN_START_TIME + " INTEGER, " +
            COLUMN_END_TIME + " INTEGER, " +
            COLUMN_STEPS + " INTEGER, " +
            COLUMN_DATE + " TEXT);";

    public StepDatabaseHelper(Context context) {
        super(context, DATABASE_NAME, null, DATABASE_VERSION);
    }

    @Override
    public void onCreate(SQLiteDatabase db) {
        db.execSQL(TABLE_CREATE);
    }

    @Override
    public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        db.execSQL("DROP TABLE IF EXISTS " + TABLE_CHUNKS);
        onCreate(db);
    }
}
