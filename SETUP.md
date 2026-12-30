# Put the Glumo board online

You need one Google account for the admin. Everything here runs on free plans, and you do not need to add a payment card.

| Part | Service |
|---|---|
| Logins (admin and members) | Firebase Authentication |
| Board data | Firebase Firestore |
| Images and daily backups | A private folder in your Google Drive |
| Website | Firebase Hosting |

The Drive folder is never shared. Members do not get a link to it. The app asks a small script that runs under your account, and the script only answers people you have approved.

## 1. Create the Firebase project

1. Open https://console.firebase.google.com and create a project. You can leave Google Analytics off.
2. Stay on the free **Spark** plan.
3. Open **Authentication**, select **Get started**, and switch on **Google** (it asks for a support email) and **Email/Password**.
4. Open **Firestore Database** and select **Create database**. Choose **europe-west3 (Frankfurt)** and **production mode**. You cannot change the location later.
5. Open **Project settings** (the gear), go to **Your apps**, and add a **Web app** (the `</>` icon). Firebase shows a block with `apiKey`, `authDomain`, `projectId` and `appId`. Keep that page open.

## 2. Fill in four files

| File | What to fill in |
|---|---|
| `public/config.js` | The four values from step 1.5, and the admin's email |
| `firestore.rules` | Replace `paste-admin-email@example.com` with the same admin email, in small letters |
| `.firebaserc` | Replace `PASTE-PROJECT-ID` with your project ID |
| `drive/Code.gs` | Replace `PASTE-PROJECT-ID` with your project ID |

These values are not secret. Never paste a password or a "service account" key into any of these files.

## 3. Set up Google Drive

1. Open https://script.google.com with the account whose Drive should hold the images, and create a new project.
2. Delete the sample code, then paste in everything from `drive/Code.gs`.
3. Open **Project Settings** and switch on **Show "appsscript.json" manifest file**. Back in the editor, open `appsscript.json` and paste in everything from `drive/appsscript.json`.
4. Choose the function **setup** at the top and select **Run**. Google asks for permission to use your Drive. If it warns that the app is not verified, that is because you wrote it yourself: select **Advanced** and continue.
5. The log shows a link to your new private folder.
6. Select **Deploy**, then **New deployment**, then **Web app**. Set **Execute as: Me** and **Who has access: Anyone**.
7. Copy the web app address. It ends in `/exec`. Paste it into `driveUrl` in `public/config.js`.

"Anyone" only means that the script can be reached. It checks the Firebase login on every request and refuses everybody you have not approved. If your company account does not offer "Anyone", its administrator has blocked it. Use another Google account for this step or ask them.

If you change `Code.gs` later, select **Deploy**, **Manage deployments**, **Edit**, **New version**. The address stays the same.

## 4. Publish

Open a terminal in the `glumo-online` folder. Sign in once:

```powershell
npx -y firebase-tools login
```

Then publish. Use the same command after every change:

```powershell
npx -y firebase-tools deploy
```

The terminal prints your address, for example `https://your-project.web.app`.

## 5. First login

1. Open the address and sign in **with the admin email**. If you use a password, confirm the email first.
2. Enter your name. You are now the admin.
3. Send the address to your team. Each person signs in and enters a name.
4. Select **Team** at the bottom right and approve them.

If a member used a name on the old board, they should enter exactly the same name. Their tasks then belong to them straight away.

## 6. Bring over the old board

1. Open `export-old-board.html` in the same browser you used for the old board.
2. Download the owner board.
3. In the online board, choose **File**, then **Import file**.

Wait until "Uploading images" disappears from the bottom of the page before you close it. The import replaces everything on the online board, so do it before the team starts.

## 7. Check it before you trust it

Use a second account as a test member:

- Before approval, the member sees only the waiting page.
- After approval, the member sees the board but no Table, Requirements, Artists or Today tab.
- An image added by the member appears for the admin and in your Drive `images` folder.
- The Drive folder link, opened with the member's account, says that access is needed.
- After **Kick**, the member is sent out of the board.

## Who can do what

| | Admin | Member (can edit) | Member (view only) |
|---|---|---|---|
| See the board | Yes | Yes | Yes |
| Edit nodes | Yes | Yes, unless locked | No |
| Set Done, Blocked or a deadline | Yes | No | No |
| Add nodes, edit the image board | Yes | If allowed in Team | No |
| Tags, requirements, reviews, Trash | Yes | No | No |
| Approve and remove people | Yes | No | No |
| Read someone else's Home notes | No | No | No |

The database checks these rules itself, so changing the web page does not get around them.

## Free limits

- Firestore: 50,000 reads and 20,000 writes a day, 1 GiB of data.
- Hosting: 10 GB of storage and 360 MB of transfer a day.
- Images count towards your Google Drive storage.

If a daily limit is reached, the board stops loading or saving until the limit resets. You are not charged.

## Good to know

- There is one admin. To change it, edit the email in `config.js` and `firestore.rules`, then publish again.
- The board needs a connection to open. If the connection drops while it is open, changes are sent when it returns.
- A backup of the board, without images, is saved in the Drive `backups` folder on each day the admin opens it. The last 30 are kept.
- Signing out removes the board from that computer.
