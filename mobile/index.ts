// The start of the app. The system can also start it without a screen, for the automatic backup in the
// background: expo-router loads no screen then, not even _layout, so the task has to be defined here.
import 'expo-router/entry';
import './src/autoBackup/task';
