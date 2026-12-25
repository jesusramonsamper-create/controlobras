// Configuración de Firebase para la sincronización entre dispositivos.
// Estos datos no son secretos (van en cualquier app web de Firebase); lo que protege los datos son las
// reglas de Firestore (solo cada usuario lee y escribe lo suyo). null = sincronización desactivada.
const FB_CONFIG = {
  apiKey: 'AIzaSyC7Gu9a_iKRq6dEoxOYqqcWDYt8nAwxB7U',
  authDomain: 'controlobras-dcb23.firebaseapp.com',
  projectId: 'controlobras-dcb23',
  storageBucket: 'controlobras-dcb23.firebasestorage.app',
  messagingSenderId: '608720922941',
  appId: '1:608720922941:web:1e3e68940f602780027d54'
};
// ID de cliente de Google (OAuth, tipo «Aplicación web») para subir las fotos a Google Drive.
// No es secreto. '' = sin Drive (también se puede pegar en la app: ⚙️ Fotos y Drive).
const DRIVE_CLIENT_ID = '608720922941-a1p7e3p4ioan9e5fauu703a076okhpva.apps.googleusercontent.com';
