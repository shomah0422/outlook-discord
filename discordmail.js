// discordmail.js
var inbox = require('inbox');
const { simpleParser } = require('mailparser');
const request = require('request');
require('dotenv').config(); // .envから設定を読み込む

// .env というファイルに保存しておく設定を読み込む
const IMAP_HOST = process.env.IMAP_HOST; // 例: outlook.office365.com
const IMAP_USER = process.env.IMAP_USER; // メールアドレス
const IMAP_PASS = process.env.IMAP_PASS; // パスワード
const DISCORD_WEBHOOK = process.env.DISCORD_WEBHOOK; // Discord Webhook URL

if (!IMAP_HOST || !IMAP_USER || !IMAP_PASS || !DISCORD_WEBHOOK) {
  console.error("必要な設定がありません。.env ファイルを確認してください。");
  process.exit(1);
}

var mailClient = inbox.createConnection(false, IMAP_HOST, {
  secureConnection: true,
  auth: {
    user: IMAP_USER,
    pass: IMAP_PASS
  }
});

mailClient.on("connect", function() {
  mailClient.openMailbox("INBOX", function(err, info) {
    if (err) {
      console.error("メールボックスを開けません:", err);
      return;
    }
    console.log("IMAPサーバーに接続しました。受信を監視しています...");
  });
});

mailClient.on("new", async function(message) {
  try {
    let mailSource = mailClient.createMessageStream(message.uid || message.UID);
    let mailParse = await simpleParser(mailSource);
    let mailBody = mailParse.text || mailParse.html || "（本文なし）";
    let mailTitle = mailParse.subject || "（件名なし）";
    let from = mailParse.from ? mailParse.from.text : "不明";
    let to = mailParse.to ? mailParse.to.text : "";

    let payload = {
      embeds: [{
        title: mailTitle,
        author: { name: from },
        footer: { text: to },
        description: "```\n" + String(mailBody).substring(0, 1900) + "\n```"
      }]
    };

    await sendRequest({
      url: DISCORD_WEBHOOK,
      headers: { 'Accept': 'application/json', 'Content-type': 'application/json' },
      method: "POST",
      json: payload
    });

    console.log("Discordに通知を送信しました:", mailTitle);
  } catch (e) {
    console.error("メール処理中にエラー:", e);
  }
});

mailClient.connect();

function sendRequest(option) {
  return new Promise((resolve, reject) => {
    request(option, function (error, response, body) {
      if (error) reject(error);
      else resolve(body);
    });
  });
}
