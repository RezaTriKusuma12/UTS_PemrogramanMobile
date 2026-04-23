import { Component, OnInit } from '@angular/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Platform, AlertController, ToastController } from '@ionic/angular';
import { App } from '@capacitor/app';

@Component({
  selector: 'app-home',
  templateUrl: './home.page.html',
  standalone: false,
})
export class HomePage implements OnInit {

  constructor(
    private platform: Platform,
    private alertCtrl: AlertController,
    private toastCtrl: ToastController
  ) {}

  data: any = {
    hari: '',
    jam: '',
    dosen: '',
    ruangan: '',
    matkul: '',
    reminder: 0
  };

  jadwalList: any[] = [];
  groupedJadwal: any = {};

  isEdit: boolean = false;
  editId: number | null = null;

  showForm: boolean = false;

  hariList: string[] = [
    'Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu'
  ];

  hariUrutan: any = {
    'Senin':1,'Selasa':2,'Rabu':3,'Kamis':4,'Jumat':5,'Sabtu':6,'Minggu':7
  };

  private readonly MAX_ANDROID_ID = 2147483647;

  private generateSafeId(): number {
    return (Date.now() % this.MAX_ANDROID_ID);
  }

  async ngOnInit() {
    await this.platform.ready();
    this.loadData();
    await this.setupNotifications();
    await this.checkNotificationSettings();
    this.setupBackButton();
  }

  // ================= SETUP NOTIFIKASI =================

  async setupNotifications() {
    try {
      const perm = await LocalNotifications.checkPermissions();
      console.log('Status izin notifikasi:', perm);
      
      if (perm.display !== 'granted') {
        const request = await LocalNotifications.requestPermissions();
        if (request.display !== 'granted') {
          await this.showMiuiNotificationGuide();
          return;
        }
      }

      await LocalNotifications.createChannel({
        id: 'jadwal_channel',
        name: 'Jadwal Kuliah',
        description: 'Notifikasi untuk jadwal kuliah',
        importance: 5,
        visibility: 1,
        vibration: true,
        sound: 'default',
        lights: true,
        lightColor: '#3880FF'
      });

      console.log('Notifikasi setup berhasil');
      await this.checkIfMiuiDevice();
      
    } catch (error) {
      console.error('Error setup notifikasi:', error);
      this.showToast('Error setup notifikasi: ' + error, 'danger');
    }
  }

  async checkIfMiuiDevice() {
    try {
      const userAgent = navigator.userAgent;
      const isMiui = userAgent.includes('MIUI') || userAgent.includes('Xiaomi');
      
      if (isMiui) {
        console.log('Terdeteksi HP Xiaomi/MIUI');
        await this.showMiuiNotificationGuide();
      }
    } catch (e) {
      console.log('Gagal deteksi device:', e);
    }
  }

  async showMiuiNotificationGuide() {
    const alert = await this.alertCtrl.create({
      header: '⚠️ Pengaturan Khusus Xiaomi/MIUI',
      message: `Agar notifikasi berfungsi dengan baik di HP Xiaomi/Redmi/Poco, lakukan langkah berikut:

1️⃣ Settings → Apps → Manage apps → Cari aplikasi ini
2️⃣ Aktifkan "Autostart" (PENTING SEKALI!)
3️⃣ Klik "Permissions" → Izinkan semua permission
4️⃣ Klik "Notifications" → Aktifkan semua notifikasi
5️⃣ Buka Recent Apps → Tap dan tahan aplikasi → Pilih "Lock"

Kemudian restart aplikasi.`,
      buttons: [
        { text: 'Nanti', role: 'cancel' },
        { 
          text: 'Buka Pengaturan', 
          handler: () => this.openAppSettings() 
        }
      ]
    });
    await alert.present();
  }

  async openAppSettings() {
    if (this.platform.is('android')) {
      try {
        await App.getInfo();
        const alert = await this.alertCtrl.create({
          header: 'Buka Pengaturan Manual',
          message: 'Silakan buka Settings → Apps → Cari aplikasi ini → Aktifkan Autostart dan izin notifikasi',
          buttons: ['OK']
        });
        await alert.present();
      } catch (e) {
        const alert = await this.alertCtrl.create({
          header: 'Buka Pengaturan Manual',
          message: 'Silakan buka Settings → Apps → Cari aplikasi ini → Aktifkan Autostart dan izin notifikasi',
          buttons: ['OK']
        });
        await alert.present();
      }
    }
  }

  async checkNotificationSettings() {
    try {
      const perm = await LocalNotifications.checkPermissions();
      console.log('Cek izin notifikasi:', perm);
      
      if (perm.display !== 'granted') {
        const alert = await this.alertCtrl.create({
          header: 'Izin Notifikasi Diperlukan',
          message: 'Aplikasi memerlukan izin notifikasi untuk mengingatkan jadwal kuliah Anda.',
          buttons: [
            { text: 'Nanti', role: 'cancel' },
            { 
              text: 'Izinkan', 
              handler: async () => {
                const request = await LocalNotifications.requestPermissions();
                if (request.display === 'granted') {
                  this.showToast('Izin notifikasi diberikan', 'success');
                } else {
                  this.showToast('Izin notifikasi ditolak', 'danger');
                }
              } 
            }
          ]
        });
        await alert.present();
      }
    } catch (error) {
      console.error('Error cek notifikasi:', error);
    }
  }

  setupBackButton() {
    this.platform.backButton.subscribeWithPriority(10, async () => {
      if (this.showForm) {
        this.showForm = false;
        return;
      }

      const alert = await this.alertCtrl.create({
        header: 'Konfirmasi',
        message: 'Apakah anda yakin mau keluar?',
        buttons: [
          { text: 'Batal', role: 'cancel' },
          { 
            text: 'Keluar', 
            handler: () => {
              App.exitApp();
            } 
          }
        ]
      });

      await alert.present();
    });
  }

  // ================= STORAGE =================

  loadData() {
    const data = localStorage.getItem('jadwal');
    if (data) {
      this.jadwalList = JSON.parse(data);
      this.sortJadwal();
      this.groupByHari();
    }
  }

  saveToStorage() {
    localStorage.setItem('jadwal', JSON.stringify(this.jadwalList));
  }

  // ================= FORM =================

  toggleForm() {
    this.showForm = !this.showForm;

    if (this.showForm) {
      this.isEdit = false;
      this.editId = null;
      this.data = {
        hari: '',
        jam: '',
        dosen: '',
        ruangan: '',
        matkul: '',
        reminder: 0
      };
    }
  }

  async simpan() {
    if (!this.data.hari) {
      this.showToast('Hari harus dipilih', 'danger');
      return;
    }

    if (!this.data.jam) {
      this.showToast('Jam harus diisi', 'danger');
      return;
    }

    if (!this.data.matkul) {
      this.showToast('Mata kuliah harus diisi', 'danger');
      return;
    }

    const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
    if (!timeRegex.test(this.data.jam)) {
      this.showToast('Format jam harus HH:MM (contoh: 14:30)', 'danger');
      return;
    }

    if (this.data.reminder < 0) {
      this.data.reminder = 0;
    }
    if (this.data.reminder > 10080) {
      this.data.reminder = 10080;
      this.showToast('Reminder maksimal 7 hari (10080 menit)', 'warning');
    }

    let savedData;

    if (this.isEdit && this.editId !== null) {
      const index = this.jadwalList.findIndex(j => j.id === this.editId);
      if (index !== -1) {
        const safeId = this.editId > this.MAX_ANDROID_ID ? this.generateSafeId() : this.editId;
        this.jadwalList[index] = { ...this.data, id: safeId };
        savedData = this.jadwalList[index];
      }
      this.isEdit = false;
      this.editId = null;
    } else {
      const newId = this.generateSafeId();
      const newData = {
        ...this.data,
        id: newId
      };
      this.jadwalList.push(newData);
      savedData = newData;
    }

    this.saveToStorage();
    this.sortJadwal();
    this.groupByHari();
    this.showForm = false;

    try {
      await this.scheduleNotif(savedData);
      this.showToast('Jadwal berhasil disimpan', 'success');
    } catch (e: any) {
      console.error("ERROR DETAIL NOTIF:", e);
      this.showToast('Jadwal tersimpan tapi notifikasi gagal: ' + (e.message || 'Cek pengaturan HP'), 'warning');
    }
  }

  // ================= NOTIFIKASI (LENGKAP DENGAN WORKAROUND BUG WEEKLY) =================

  async scheduleNotif(data: any) {
    if (data.id > this.MAX_ANDROID_ID || data.id < 0) {
      data.id = this.generateSafeId();
    }

    const [hour, minute] = data.jam.split(':').map(Number);

    const hariMap: any = {
      'Minggu': 0, 'Senin': 1, 'Selasa': 2, 
      'Rabu': 3, 'Kamis': 4, 'Jumat': 5, 'Sabtu': 6
    };

    const targetDay = hariMap[data.hari];

    // Cancel notifikasi lama
    await LocalNotifications.cancel({
      notifications: [
        { id: data.id },
        { id: data.id + 1 },
        { id: data.id + 2 },
        { id: data.id + 3 }
      ]
    });

    const now = new Date();
    let next = new Date();
    next.setHours(hour, minute, 0, 0);

    let diff = targetDay - now.getDay();
    if (diff < 0) diff += 7;
    if (diff === 0 && next <= now) diff = 7;
    next.setDate(now.getDate() + diff);

    if (isNaN(next.getTime())) {
      throw new Error('Tanggal tidak valid');
    }

    // ========== WORKAROUND: NOTIFIKASI SEKALI JALAN UNTUK MINGGU PERTAMA ==========
    if (next > now) {
      await LocalNotifications.schedule({
        notifications: [
          {
            title: `📚 ${data.matkul}`,
            body: `${data.dosen ? '👨‍🏫 ' + data.dosen : ''} ${data.ruangan ? '| 🏠 ' + data.ruangan : ''}`,
            id: data.id + 2,
            schedule: {
              at: next,
              allowWhileIdle: true
            },
            channelId: 'jadwal_channel'
          }
        ]
      });
      console.log(`Notifikasi SATU KALI (minggu pertama) dijadwalkan untuk ${next.toLocaleString()}`);
    }

    // ========== NOTIFIKASI UTAMA REPEAT MINGGUAN ==========
    let mainBody = '';
    if (data.dosen && data.ruangan) {
      mainBody = `👨‍🏫 ${data.dosen} | 🏠 ${data.ruangan}`;
    } else if (data.dosen) {
      mainBody = `👨‍🏫 ${data.dosen}`;
    } else if (data.ruangan) {
      mainBody = `🏠 ${data.ruangan}`;
    } else {
      mainBody = 'Jadwal kuliah dimulai';
    }

    await LocalNotifications.schedule({
      notifications: [
        {
          title: `📚 ${data.matkul}`,
          body: mainBody,
          id: data.id,
          schedule: {
            on: {
              hour: hour,
              minute: minute,
              weekday: targetDay
            },
            every: 'week',
            repeats: true,
            allowWhileIdle: true
          },
          channelId: 'jadwal_channel'
        }
      ]
    });

    console.log(`Notifikasi UTAMA (repeat mingguan) dijadwalkan untuk hari ${data.hari} jam ${data.jam}`);

    // ========== REMINDER ==========
    if (data.reminder && data.reminder > 0) {
      const reminderDate = new Date(next.getTime() - (data.reminder * 60000));
      const reminderHour = reminderDate.getHours();
      const reminderMinute = reminderDate.getMinutes();

      if (reminderDate > now) {
        let reminderBody = `Jadwal akan segera dimulai!`;
        if (data.dosen && data.ruangan) {
          reminderBody = `👨‍🏫 ${data.dosen} | 🏠 ${data.ruangan}`;
        } else if (data.dosen) {
          reminderBody = `👨‍🏫 ${data.dosen}`;
        } else if (data.ruangan) {
          reminderBody = `🏠 ${data.ruangan}`;
        }
        
        // Reminder SEKALI JALAN untuk minggu pertama
        await LocalNotifications.schedule({
          notifications: [
            {
              title: `⏰ ${data.reminder} menit lagi: ${data.matkul}`,
              body: reminderBody,
              id: data.id + 3,
              schedule: {
                at: reminderDate,
                allowWhileIdle: true
              },
              channelId: 'jadwal_channel'
            }
          ]
        });
        
        // Reminder REPEAT MINGGUAN untuk minggu berikutnya
        await LocalNotifications.schedule({
          notifications: [
            {
              title: `⏰ ${data.reminder} menit lagi: ${data.matkul}`,
              body: reminderBody,
              id: data.id + 1,
              schedule: {
                on: {
                  hour: reminderHour,
                  minute: reminderMinute,
                  weekday: targetDay
                },
                every: 'week',
                repeats: true,
                allowWhileIdle: true
              },
              channelId: 'jadwal_channel'
            }
          ]
        });
        
        console.log(`Reminder dijadwalkan: sekali jalan (ID ${data.id + 3}) + repeat mingguan (ID ${data.id + 1})`);
      }
    }
  }

  // ================= CRUD =================

  edit(j: any) {
    this.data = { ...j };
    this.isEdit = true;
    this.editId = j.id;
    this.showForm = true;
  }

  async hapus(id: number) {
    const alert = await this.alertCtrl.create({
      header: 'Konfirmasi Hapus',
      message: 'Apakah anda yakin ingin menghapus jadwal ini?',
      buttons: [
        { text: 'Batal', role: 'cancel' },
        {
          text: 'Hapus',
          role: 'destructive',
          handler: async () => {
            await LocalNotifications.cancel({
              notifications: [
                { id: id },
                { id: id + 1 },
                { id: id + 2 },
                { id: id + 3 }
              ]
            });

            this.jadwalList = this.jadwalList.filter(j => j.id !== id);
            this.saveToStorage();
            this.sortJadwal();
            this.groupByHari();
            this.showToast('Jadwal berhasil dihapus', 'success');
          }
        }
      ]
    });

    await alert.present();
  }

  // ================= UTILITY =================

  sortJadwal() {
    this.jadwalList.sort((a, b) => {
      const hariA = this.hariUrutan[a.hari];
      const hariB = this.hariUrutan[b.hari];

      if (hariA !== hariB) return hariA - hariB;
      return a.jam.localeCompare(b.jam);
    });
  }

  groupByHari() {
    this.groupedJadwal = {};
    this.hariList.forEach(hari => {
      this.groupedJadwal[hari] = this.jadwalList.filter(j => j.hari === hari);
    });
  }

  async showToast(message: string, color: string = 'primary') {
    const toast = await this.toastCtrl.create({
      message: message,
      duration: 3000,
      color: color,
      position: 'bottom',
      buttons: color === 'warning' ? [
        {
          text: 'Pengaturan',
          handler: () => {
            this.openAppSettings();
          }
        }
      ] : []
    });
    await toast.present();
  }
}