/**
 * ReSell backend — Google Apps Script
 * Run setupResell() once from the Apps Script editor.
 * Deploy as a Web App: Execute as Me; access Anyone.
 */

const RESSELL = {
  VERSION: '1.0.0',
  TABLES: {
    Users: ['userId','name','email','mobile','passwordHash','salt','googleSub','avatarUrl','createdAt','status'],
    Listings: ['listingId','sellerId','title','description','price','category','condition','area','city','state','latitude','longitude','imageUrls','status','views','createdAt','updatedAt'],
    Favorites: ['favoriteId','userId','listingId','createdAt'],
    Conversations: ['conversationId','listingId','buyerId','sellerId','lastMessage','lastMessageAt','createdAt','status'],
    Messages: ['messageId','conversationId','senderId','body','createdAt','readAt'],
    Reports: ['reportId','reporterId','listingId','reason','details','createdAt','status']
  },
  SESSION_SECONDS: 21600,
  MAX_IMAGE_BYTES: 1500000
};

function setupResell() {
  const props = PropertiesService.getScriptProperties();
  let spreadsheetId = props.getProperty('SPREADSHEET_ID');
  if (!spreadsheetId) {
    const ss = SpreadsheetApp.create('ReSell Marketplace Database');
    spreadsheetId = ss.getId();
    props.setProperty('SPREADSHEET_ID', spreadsheetId);
    Object.keys(RESSELL.TABLES).forEach(name => {
      const sheet = name === 'Users' ? ss.getSheets()[0] : ss.insertSheet(name);
      sheet.setName(name);
      sheet.getRange(1, 1, 1, RESSELL.TABLES[name].length).setValues([RESSELL.TABLES[name]]);
      sheet.setFrozenRows(1);
    });
  }
  // Add newly introduced columns to an existing database without deleting user data.
  const usersSheet = SpreadsheetApp.openById(spreadsheetId).getSheetByName('Users');
  const existingHeaders = usersSheet.getRange(1, 1, 1, usersSheet.getLastColumn()).getValues()[0];
  RESSELL.TABLES.Users.forEach(header => {
    if (existingHeaders.indexOf(header) < 0) {
      usersSheet.getRange(1, usersSheet.getLastColumn() + 1).setValue(header);
      existingHeaders.push(header);
    }
  });
  let folderId = props.getProperty('IMAGE_FOLDER_ID');
  if (!folderId) {
    const folder = DriveApp.createFolder('ReSell Listing Images');
    folderId = folder.getId();
    props.setProperty('IMAGE_FOLDER_ID', folderId);
  }
  if (!props.getProperty('TOKEN_SECRET')) {
    props.setProperty('TOKEN_SECRET', Utilities.getUuid() + Utilities.getUuid());
  }
  Logger.log('ReSell database: ' + SpreadsheetApp.openById(spreadsheetId).getUrl());
  Logger.log('Image folder: https://drive.google.com/drive/folders/' + folderId);
  Logger.log('Setup complete. Set GOOGLE_CLIENT_ID in Script Properties before enabling Google sign-in.');
}

function doGet(e) {
  const view = e && e.parameter && e.parameter.view;
  if (view === 'bridge') {
    return HtmlService.createHtmlOutputFromFile('Bridge')
      .setTitle('ReSell connection')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
  return HtmlService.createHtmlOutput('<h3>ReSell API is running</h3><p>Use the ReSell website to connect.</p>');
}

function getPublicConfig() {
  const props = PropertiesService.getScriptProperties();
  return { ok: true, version: RESSELL.VERSION, googleClientId: props.getProperty('GOOGLE_CLIENT_ID') || '' };
}

function apiCall(action, payload) {
  payload = payload || {};
  try {
    const routes = {
      health: apiHealth,
      listListings: apiListListings,
      getListing: apiGetListing,
      signUp: apiSignUp,
      signIn: apiSignIn,
      googleSignIn: apiGoogleSignIn,
      me: apiMe,
      signOut: apiSignOut,
      createListing: apiCreateListing,
      updateListing: apiUpdateListing,
      deleteListing: apiDeleteListing,
      toggleFavorite: apiToggleFavorite,
      listFavorites: apiListFavorites,
      createConversation: apiCreateConversation,
      listConversations: apiListConversations,
      listMessages: apiListMessages,
      sendMessage: apiSendMessage,
      markMessagesRead: apiMarkMessagesRead,
      reportListing: apiReportListing
    };
    if (!routes[action]) throw new Error('Unknown action.');
    return { ok: true, data: routes[action](payload) };
  } catch (err) {
    return { ok: false, error: safeError_(err) };
  }
}

function apiHealth() {
  const ss = db_();
  return { status: 'ok', version: RESSELL.VERSION, database: ss.getName(), timestamp: new Date().toISOString() };
}

function apiListListings(p) {
  const rows = rows_('Listings').filter(r => r.status === 'active');
  const q = String(p.query || '').trim().toLowerCase();
  const category = String(p.category || '').trim().toLowerCase();
  const area = String(p.area || '').trim().toLowerCase();
  const city = String(p.city || 'Mumbai').trim().toLowerCase();
  const min = p.minPrice === '' || p.minPrice == null ? 0 : Number(p.minPrice);
  const max = p.maxPrice === '' || p.maxPrice == null ? Infinity : Number(p.maxPrice);
  const filtered = rows.filter(r => {
    const text = [r.title,r.description,r.category,r.area,r.city].join(' ').toLowerCase();
    return (!q || text.includes(q)) &&
      (!category || String(r.category).toLowerCase() === category) &&
      (!area || String(r.area).toLowerCase().includes(area)) &&
      (!city || String(r.city).toLowerCase() === city) &&
      Number(r.price) >= min && Number(r.price) <= max;
  });
  filtered.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
  const limit = Math.min(Math.max(Number(p.limit) || 24, 1), 60);
  const offset = Math.max(Number(p.offset) || 0, 0);
  const usersById = Object.fromEntries(rows_('Users').map(u => [u.userId, u]));
  return { items: filtered.slice(offset, offset + limit).map(r => publicListing_(r, usersById)), total: filtered.length, offset, limit };
}

function apiGetListing(p) {
  const listing = rows_('Listings').find(r => r.listingId === String(p.listingId));
  if (!listing || listing.status !== 'active') throw new Error('Listing not found.');
  listing.views = Number(listing.views || 0) + 1;
  updateRow_('Listings', 'listingId', listing.listingId, { views: listing.views });
  return publicListing_(listing);
}

function apiSignUp(p) {
  const name = clean_(p.name, 80);
  const email = email_(p.email);
  const mobile = mobile_(p.mobile);
  const password = String(p.password || '');
  if (name.length < 2) throw new Error('Enter your name.');
  if (password.length < 10) throw new Error('Password must be at least 10 characters.');
  const users = rows_('Users');
  if (users.some(u => u.email === email)) throw new Error('An account with this email already exists.');
  if (users.some(u => u.mobile && mobile_(u.mobile) === mobile)) throw new Error('An account with this mobile number already exists.');
  const salt = Utilities.getUuid();
  const user = { userId: Utilities.getUuid(), name, email, mobile, passwordHash: hashPassword_(salt, password), salt, googleSub: '', avatarUrl: '', createdAt: now_(), status: 'active' };
  append_('Users', user);
  return sessionFor_(user);
}

function apiSignIn(p) {
  const identifier = String(p.identifier || p.email || '').trim();
  if (!identifier) throw new Error('Enter your email address or mobile number.');
  const isEmail = identifier.indexOf('@') >= 0;
  const normalized = isEmail ? email_(identifier) : mobile_(identifier);
  const password = String(p.password || '');
  const cache = CacheService.getScriptCache();
  const attemptsKey = 'login-attempts:' + tokenKey_(normalized);
  const attempts = Number(cache.get(attemptsKey) || 0);
  if (attempts >= 8) throw new Error('Too many attempts. Please wait 15 minutes before trying again.');
  const user = rows_('Users').find(u =>
    u.status === 'active' && (isEmail ? u.email === normalized : Boolean(u.mobile) && mobile_(u.mobile) === normalized)
  );
  if (!user || !user.passwordHash || hashPassword_(user.salt, password) !== user.passwordHash) {
    cache.put(attemptsKey, String(attempts + 1), 900);
    throw new Error('Email/mobile number or password is incorrect.');
  }
  cache.remove(attemptsKey);
  return sessionFor_(user);
}

function apiGoogleSignIn(p) {
  const idToken = String(p.idToken || '');
  if (!idToken) throw new Error('Google sign-in token is missing.');
  const clientId = PropertiesService.getScriptProperties().getProperty('GOOGLE_CLIENT_ID');
  if (!clientId) throw new Error('Google sign-in has not been configured yet.');
  const response = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken), { muteHttpExceptions: true });
  if (response.getResponseCode() !== 200) throw new Error('Google could not verify this sign-in.');
  const info = JSON.parse(response.getContentText());
  if (info.aud !== clientId || info.email_verified !== 'true' || !info.sub || !info.email) throw new Error('Google account verification failed.');
  const email = email_(info.email);
  let user = rows_('Users').find(u => u.googleSub === info.sub || u.email === email);
  if (user && user.status !== 'active') throw new Error('This account is disabled.');
  if (!user) {
    user = { userId: Utilities.getUuid(), name: clean_(info.name || info.given_name || 'ReSell member',80), email, passwordHash: '', salt: '', googleSub: info.sub, avatarUrl: String(info.picture || ''), createdAt: now_(), status: 'active' };
    append_('Users', user);
  } else if (!user.googleSub) {
    updateRow_('Users','userId',user.userId,{googleSub:info.sub,avatarUrl:String(info.picture || user.avatarUrl || '')});
    user.googleSub = info.sub;
  }
  return sessionFor_(user);
}

function apiMe(p) {
  return publicUser_(requireUser_(p.token));
}

function apiSignOut(p) {
  if (p.token) CacheService.getScriptCache().remove('session:' + tokenKey_(p.token));
  return { signedOut: true };
}

function apiCreateListing(p) {
  const user = requireUser_(p.token);
  const title = clean_(p.title, 100);
  const description = clean_(p.description, 1500);
  const price = Number(p.price);
  const category = clean_(p.category, 40);
  const area = clean_(p.area, 80);
  if (title.length < 5) throw new Error('Title must contain at least 5 characters.');
  if (!Number.isFinite(price) || price <= 0 || price > 100000000) throw new Error('Enter a valid price.');
  if (!category || !area) throw new Error('Choose a category and enter your area.');
  const images = Array.isArray(p.images) ? p.images.slice(0,5).map(saveImage_).filter(Boolean) : [];
  const listing = {
    listingId: Utilities.getUuid(), sellerId: user.userId, title, description, price, category,
    condition: clean_(p.condition || 'Good',30), area, city: clean_(p.city || 'Mumbai',60), state: clean_(p.state || 'Maharashtra',60),
    latitude: Number(p.latitude) || '', longitude: Number(p.longitude) || '', imageUrls: JSON.stringify(images),
    status: 'active', views: 0, createdAt: now_(), updatedAt: now_()
  };
  append_('Listings', listing);
  return publicListing_(listing);
}

function apiUpdateListing(p) {
  const user = requireUser_(p.token);
  const current = rows_('Listings').find(r => r.listingId === String(p.listingId));
  if (!current || current.sellerId !== user.userId) throw new Error('You cannot edit this listing.');
  const patch = {};
  ['title','description','category','condition','area'].forEach(k => { if (p[k] != null) patch[k] = clean_(p[k], k === 'description' ? 1500 : 100); });
  if (p.price != null) {
    const price = Number(p.price);
    if (!Number.isFinite(price) || price <= 0) throw new Error('Enter a valid price.');
    patch.price = price;
  }
  patch.updatedAt = now_();
  updateRow_('Listings','listingId',current.listingId,patch);
  return publicListing_(Object.assign({},current,patch));
}

function apiDeleteListing(p) {
  const user = requireUser_(p.token);
  const current = rows_('Listings').find(r => r.listingId === String(p.listingId));
  if (!current || current.sellerId !== user.userId) throw new Error('You cannot remove this listing.');
  updateRow_('Listings','listingId',current.listingId,{status:'removed',updatedAt:now_()});
  return { removed: true };
}

function apiToggleFavorite(p) {
  const user = requireUser_(p.token);
  const listingId = String(p.listingId || '');
  const existing = rows_('Favorites').find(r => r.userId === user.userId && r.listingId === listingId);
  if (existing) {
    deleteRow_('Favorites','favoriteId',existing.favoriteId);
    return { saved: false };
  }
  if (!rows_('Listings').some(r => r.listingId === listingId && r.status === 'active')) throw new Error('Listing not found.');
  append_('Favorites',{favoriteId:Utilities.getUuid(),userId:user.userId,listingId,createdAt:now_()});
  return { saved: true };
}

function apiListFavorites(p) {
  const user = requireUser_(p.token);
  const ids = rows_('Favorites').filter(r => r.userId === user.userId).map(r => r.listingId);
  const usersById = Object.fromEntries(rows_('Users').map(u => [u.userId, u]));
  const items = rows_('Listings').filter(r => ids.indexOf(r.listingId) >= 0 && r.status === 'active').map(r => publicListing_(r, usersById));
  return { items };
}

function apiCreateConversation(p) {
  const user = requireUser_(p.token);
  const listing = rows_('Listings').find(r => r.listingId === String(p.listingId) && r.status === 'active');
  if (!listing) throw new Error('Listing not found.');
  if (listing.sellerId === user.userId) throw new Error('You cannot message yourself.');
  let convo = rows_('Conversations').find(c => c.listingId === listing.listingId && c.buyerId === user.userId && c.sellerId === listing.sellerId && c.status === 'active');
  if (!convo) {
    convo = {conversationId:Utilities.getUuid(),listingId:listing.listingId,buyerId:user.userId,sellerId:listing.sellerId,lastMessage:'',lastMessageAt:'',createdAt:now_(),status:'active'};
    append_('Conversations',convo);
  }
  return publicConversation_(convo, user.userId);
}

function apiListConversations(p) {
  const user = requireUser_(p.token);
  return { items: rows_('Conversations').filter(c => (c.buyerId === user.userId || c.sellerId === user.userId) && c.status === 'active').sort((a,b) => new Date(b.lastMessageAt || b.createdAt)-new Date(a.lastMessageAt || a.createdAt)).map(c => publicConversation_(c,user.userId)) };
}

function apiListMessages(p) {
  const user = requireUser_(p.token);
  const convo = conversationForUser_(p.conversationId,user.userId);
  const items = rows_('Messages').filter(m => m.conversationId === convo.conversationId).slice(-100).map(m => ({
    messageId:m.messageId, senderId:m.senderId, body:m.body, createdAt:m.createdAt, readAt:m.readAt
  }));
  return { items };
}

function apiSendMessage(p) {
  const user = requireUser_(p.token);
  const convo = conversationForUser_(p.conversationId,user.userId);
  const body = clean_(p.body,2000);
  if (!body.trim()) throw new Error('Message cannot be empty.');
  const message = {messageId:Utilities.getUuid(),conversationId:convo.conversationId,senderId:user.userId,body,createdAt:now_(),readAt:''};
  append_('Messages',message);
  updateRow_('Conversations','conversationId',convo.conversationId,{lastMessage:body.slice(0,160),lastMessageAt:message.createdAt});
  return {messageId:message.messageId,body:message.body,senderId:message.senderId,createdAt:message.createdAt};
}

function apiMarkMessagesRead(p) {
  const user = requireUser_(p.token);
  const convo = conversationForUser_(p.conversationId,user.userId);
  const sheet = db_().getSheetByName('Messages');
  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const idx = Object.fromEntries(headers.map((h,i)=>[h,i]));
  const updates = [];
  for (let i=1;i<values.length;i++) {
    if (values[i][idx.conversationId] === convo.conversationId && values[i][idx.senderId] !== user.userId && !values[i][idx.readAt]) updates.push(i+1);
  }
  updates.forEach(row => sheet.getRange(row,idx.readAt+1).setValue(now_()));
  return { marked: updates.length };
}

function apiReportListing(p) {
  const user = requireUser_(p.token);
  const listingId = String(p.listingId || '');
  if (!rows_('Listings').some(r => r.listingId === listingId)) throw new Error('Listing not found.');
  append_('Reports',{reportId:Utilities.getUuid(),reporterId:user.userId,listingId,reason:clean_(p.reason,80),details:clean_(p.details,1000),createdAt:now_(),status:'open'});
  return { reported: true };
}

function saveImage_(item) {
  if (!item || !item.data || !item.mimeType) return '';
  const raw = String(item.data);
  const match = raw.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) throw new Error('Use a JPG, PNG or WebP image.');
  const bytes = Utilities.base64Decode(match[2]);
  if (bytes.length > RESSELL.MAX_IMAGE_BYTES) throw new Error('Each image must be under 1.5 MB.');
  const folder = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('IMAGE_FOLDER_ID'));
  const file = folder.createFile(Utilities.newBlob(bytes,match[1],'resell-' + Utilities.getUuid()));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK,DriveApp.Permission.VIEW);
  return 'https://drive.google.com/uc?export=view&id=' + file.getId();
}

function sessionFor_(user) {
  const token = Utilities.getUuid().replace(/-/g,'') + Utilities.getUuid().replace(/-/g,'');
  CacheService.getScriptCache().put('session:' + tokenKey_(token),user.userId,RESSELL.SESSION_SECONDS);
  return { token, expiresIn:RESSELL.SESSION_SECONDS, user:publicUser_(user) };
}

function requireUser_(token) {
  if (!token) throw new Error('Please sign in to continue.');
  const userId = CacheService.getScriptCache().get('session:' + tokenKey_(token));
  if (!userId) throw new Error('Your session has expired. Please sign in again.');
  const user = rows_('Users').find(u => u.userId === userId && u.status === 'active');
  if (!user) throw new Error('Account not found or disabled.');
  return user;
}

function conversationForUser_(id,userId) {
  const convo = rows_('Conversations').find(c => c.conversationId === String(id) && (c.buyerId === userId || c.sellerId === userId) && c.status === 'active');
  if (!convo) throw new Error('Conversation not found.');
  return convo;
}

function publicConversation_(c,userId) {
  const otherId = c.buyerId === userId ? c.sellerId : c.buyerId;
  const other = rows_('Users').find(u => u.userId === otherId);
  const listing = rows_('Listings').find(l => l.listingId === c.listingId);
  return {conversationId:c.conversationId,listingId:c.listingId,listingTitle:listing ? listing.title : 'Listing',otherUser:other ? {userId:other.userId,name:other.name,avatarUrl:other.avatarUrl} : null,lastMessage:c.lastMessage,lastMessageAt:c.lastMessageAt,createdAt:c.createdAt};
}

function publicListing_(r, usersById) {
  let images = [];
  try { images = JSON.parse(r.imageUrls || '[]'); } catch(e) {}
  const seller = usersById ? usersById[r.sellerId] : rows_('Users').find(u => u.userId === r.sellerId);
  return {listingId:r.listingId,sellerId:r.sellerId,sellerName:seller ? seller.name : 'Member',title:r.title,description:r.description,price:Number(r.price),category:r.category,condition:r.condition,area:r.area,city:r.city,state:r.state,latitude:r.latitude,longitude:r.longitude,images,views:Number(r.views || 0),createdAt:r.createdAt,updatedAt:r.updatedAt};
}

function publicUser_(u) {
  return {userId:u.userId,name:u.name,email:u.email,mobile:u.mobile || '',avatarUrl:u.avatarUrl || '',createdAt:u.createdAt};
}

function db_() {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('Backend is not initialized. Run setupResell() first.');
  return SpreadsheetApp.openById(id);
}

function rows_(name) {
  const sheet = db_().getSheetByName(name);
  if (!sheet) throw new Error('Database table missing: ' + name);
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0];
  return values.slice(1).filter(row => row.some(v => v !== '')).map(row => {
    const obj = {};
    headers.forEach((h,i) => { obj[h] = row[i] instanceof Date ? row[i].toISOString() : row[i]; });
    return obj;
  });
}

function append_(name,obj) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = db_().getSheetByName(name);
    const headers = RESSELL.TABLES[name];
    sheet.appendRow(headers.map(h => obj[h] == null ? '' : obj[h]));
  } finally { lock.releaseLock(); }
}

function updateRow_(name,key,value,patch) {
  const sheet = db_().getSheetByName(name);
  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  const keyCol = headers.indexOf(key);
  if (keyCol < 0) throw new Error('Invalid table key.');
  for (let i=1;i<data.length;i++) {
    if (String(data[i][keyCol]) === String(value)) {
      Object.keys(patch).forEach(k => {
        const col = headers.indexOf(k);
        if (col >= 0) sheet.getRange(i+1,col+1).setValue(patch[k]);
      });
      return true;
    }
  }
  throw new Error('Record not found.');
}

function deleteRow_(name,key,value) {
  const sheet = db_().getSheetByName(name);
  const data = sheet.getDataRange().getValues();
  const col = data[0].indexOf(key);
  for (let i=data.length-1;i>=1;i--) if (String(data[i][col]) === String(value)) { sheet.deleteRow(i+1); return true; }
  return false;
}

function hashPassword_(salt,password) {
  const secret = PropertiesService.getScriptProperties().getProperty('TOKEN_SECRET');
  if (!secret) throw new Error('Backend secret is missing. Run setupResell() first.');
  let value = salt + ':' + password;
  for (let i = 0; i < 5000; i++) {
    value = Utilities.base64EncodeWebSafe(
      Utilities.computeHmacSha256Signature(value, secret, Utilities.Charset.UTF_8)
    );
  }
  return value;
}

function tokenKey_(token) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(token),Utilities.Charset.UTF_8)).replace(/=+$/,'');
}

function mobile_(value) {
  let mobile = String(value || '').replace(/[\\s()-]/g, '');
  if (mobile.startsWith('+91')) mobile = mobile.slice(3);
  else if (mobile.startsWith('91') && mobile.length === 12) mobile = mobile.slice(2);
  if (!/^[6-9]\\d{9}$/.test(mobile)) throw new Error('Enter a valid 10-digit Indian mobile number.');
  return '+91' + mobile;
}

function email_(value) {
  const email = String(value || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.');
  return email;
}

function clean_(value,max) {
  return String(value == null ? '' : value).replace(/[<>\u0000-\u001F]/g,' ').trim().slice(0,max);
}

function now_() { return new Date().toISOString(); }
function safeError_(err) { return String(err && err.message ? err.message : err).slice(0,240); }
