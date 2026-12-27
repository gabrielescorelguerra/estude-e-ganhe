import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.estudeeganhe',
  appName: 'Estude e Ganhe',
  webDir: 'dist',
  backgroundColor: '#FFFFFF',
  android: { allowMixedContent: false },
  plugins: {
    LocalNotifications: { smallIcon: 'ic_stat_icon', iconColor: '#4F9D6B' },
  },
};
export default config;
