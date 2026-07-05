/**
 * Utility to generate a secure Samsung Wallet JWS-wrapped JWE token (cdata).
 * Uses dynamic import for jose to ensure crypto polyfill is applied first.
 */

// --- CONFIGURATION ---
const samsungCertPem = `-----BEGIN CERTIFICATE-----
MIIDgTCCAmmgAwIBAgIIA9EyL/bjBIkwDQYJKoZIhvcNAQELBQAwfDEbMBkGA1UE
AwwSd2FsbGV0LnNhbXN1bmcuY29tMQ8wDQYDVQQLDAZXYWxsZXQxHDAaBgNVBAoM
E1NhbXN1bmcgRWxlY3Ryb25pY3MxDjAMBgNVBAcMBVN1d29uMREwDwYDVQQIDAhH
eWVvbmdnaTELMAkGA1UEBhMCS1IwHhcNMjYwNDA2MDUwMDI0WhcNNDEwNDA3MDUw
MDI0WjCBhDERMA8GA1UECAwIR3llb25nZ2kxDjAMBgNVBAcMBVN1d29uMRwwGgYD
VQQKDBNTYW1zdW5nIEVsZWN0cm9uaWNzMQ8wDQYDVQQLDAZXYWxsZXQxCzAJBgNV
BAYTAklOMSMwIQYDVQQDDBpwYXJ0bmVyLndhbGxldC5zYW1zdW5nLmNvbTCCASIw
DQYJKoZIhvcNAQEBBQADggEPADCCAQoCggEBANvi60G4EVevpIZ9pqkes6Emu9wH
lFATOkShQBerV/rzEwJgkZ7ft/cLramfIhsWIcDjAyQbG02IkroleqpvsByHCrQS
GrVDg/GSoekNLpWXCNV6MCja79vkHRZ0/Wkpav3bi4GkPzMSONlddEK72wR9H+CA
BnsfReyCcm2ijOTXYu+L3aZcSD0UOsg1wB4G95/CTswqVc/kH7pt/JhJql6HmXz8
FmRn5QgAXmqWVxC8Y6J8CNwsVSBwr0ti1liyEv5Xn2tG8imyk+LTopCJ1OgxPItb
w2ditykP8KvEc5Di1EtZpgwxa3o+3KSwgaiqWhOwHJlEAqU27+ABkVH28JkCAwEA
ATANBgkqhkiG9w0BAQsFAAOCAQEAosO8wEASXoU9XQMVzxfWdkdJ4KY17EZWhPVs
TZq7VSsCWjtnddediEZhc96dF6NnPvtAIjIjohElxYwe81kPLxooo4gHEYD3L44z
hS1A4WAWAcAZ5ue5CI/z7MK20TQqfRdT0eqXBtbS3llY/CxM2/LVTX2Qm8hi3m3T
8DEQ+WvOB4GC3UnAkwC3FGJrL+y+m/x7BBAi2S31vnbTVfeHDqs9A3NGNBu9igS0
q91CsImveN6TzvGI0dg+S4DRQ+GMXvJpdVf3vKAtz1fdySp6lJxWf9X69OlPu57+
KOzNsPEuH/j/CBWGuGED6ALenFz12xSJaxSVkhswWeA4IbeEiA==
-----END CERTIFICATE-----`;

const partnerPrivateKeyPem = `-----BEGIN PRIVATE KEY-----
MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQD3RIho93QMyO7q
JPZnvfE/1MxeHic79Trgp+w1mVJ4u3QTHtRd+gg0IFxbZfAu6l6PgAkz24vQwpVt
lfTgyoPu9Kgam2xTD0rGN4nyz+mAUaHyzXotxLqHkDigSg/j/C/NRclIZv6OOKFT
RGO/uKpJHZXde2ZUORaE206wwmBNBZpzEf7UA4mgZYsoz9MwI5xa0PfiNEZeKtMS
WdH0aecniEP2RyqQs0mXpmea/E4pBTr89PyEXPMUoRATc6X0kpvQGE/jZxj2x0Bb
nkyNgdf+KxyD20evewp3oboKuv4LUXxgFLBlnCIekMQ12CA5IzdRb76VNmK4BrDn
ApsYS8NLAgMBAAECggEABxTyZzc3HqqelRwr5nq9LxvUIpnwe7ohTo/gpwRWJVkR
EP8gC/T+SSfoHUIFKALUZH3BRbfzAC6igvn5gnqqXqypJ+Htr09Pz++FRuwHfwJX
hhG2fxsUUI+j34tfeyMc518pTaaNgdtDW5Qo2zPZxLBRO3+uRZlA+NsjHNLkWTBS
ey+EZHjDn7nzZxZa2xgt1fcDm4qxBI26zFQFuKXYsv7U4xfFbk2meBbt1hb2tyWg
uY155K3UAHlJ6dBXUoYb3bVvMbQU1eyJG+H34Gri0XjY3/Ejv+4YQRVLEPzXWQwk
f5yUFsc4UKyUZXCyXHwcxXIddJazRj2DB2KCtC6VSQKBgQD/x4ERpihQgxMQdu2i
WXCG3J4Xb+TD4mHNI2EPcNCJY56FBg27Wfb/lI9mky73C+bKednEhL2SrnJ9ragU
1RGh07cmCo/hLLVem2kZA3okXvw0V0+KDUE0zNKhUOrxEt6ce5s54BpVLq/WYn/a
du3ATqdwIuZW//Lhz+C/Fa3MRwKBgQD3eyYOUqjiCD11O/DtrK/04GsgeRbVGeSp
dGIuTjGqBxRzhrTuLkS1P5d90qNcAjQkhP0EJmULzCkQRQcDbztdkuknyEzY3Nc7
Bx51FtCRnMYdHwqfnm2jCwYtSDbXYqDDSNhuBE47ssqNQp/nN5L99W6TorWJegzR
A44jp+FG3QKBgEwg4yePntwnxxrVavExUa6yJ1OueBZdYOKfrxnbaBYcUmghXyDu
K/fyDaRoFkhtgGmvTsORBqOLzIPflfFtYWwbCZ4G8sAAgJMCCovpXwdIRiSGACSE
wW2nsOFWpjbOePd2SsM1EmFcHfXfJ1KspyLfxjI4EPq//1h6eNgm6a2tAoGAYvlr
VNsWE5+8BIC+cC9aB5MhBNGoof1DB8o14dL/5cIDGdjLz13NuLb//SAamReAhwJw
thIs4zT5Tzpr/aGkml3AxVpD8Y8QvNiyA53mN/X8/XSGqSORMV2dUMrKtAULyk39
0LIEH7f3bdsxXCVLsilP2dd+xsZ7DbRgSj4/yDkCgYEAv1/JIj/gVAEmZ9C3xVR3
pz4gbmUFAESnMH4I/oPG9qtt9csJYmL8VTWHUBpAwHEbIDK/AnxPpD1a5myP94Vc
zGUPnULFlCnUzXpRoJ5zwujoB75NtW6+kWyyo9YbWuSayNl6oUNAQycr666buULn
wpdQHeYtyurcGW8AwKt2K5Y=
-----END PRIVATE KEY-----`;

const partnerId = "4145536827365138496";
const certificateId = "XgQ1";
const cardId = "3j1v7v08cbmg0";

/**
 * Ensures globalThis.crypto is available before jose is loaded.
 * jose checks for crypto at module evaluation time, so this must run first.
 */
function ensureCryptoAvailable() {
  if (typeof globalThis !== 'undefined' && !globalThis.crypto) {
    // In browsers, window.crypto is always available over HTTPS
    if (typeof window !== 'undefined' && window.crypto) {
      (globalThis as any).crypto = window.crypto;
    }
  }
}

export const createSamsungWalletCdataToken = async (ticketId: string, attendee: any, eventData: any) => {
  try {
    // CRITICAL: Polyfill crypto BEFORE loading jose
    ensureCryptoAvailable();

    // Dynamic import so jose module evaluation happens AFTER crypto is available
    const { CompactSign, importPKCS8, importX509, CompactEncrypt } = await import('jose');

    const timestamp = Date.now();
    const payload = {
      "iss": partnerId,
      "iat": Math.floor(timestamp / 1000),
      "cardId": cardId,
      "card": {
        "type": "ticket",
        "subType": "entrances",
        "data": [
          {
            "refId": String(ticketId || "NXS-SMSG-" + timestamp),
            "createdAt": timestamp,
            "updatedAt": timestamp,
            "language": "en",
            "attributes": {
              "title": String(eventData.title || "Event").substring(0, 64),
              "category": "Entrance",
              "eventId": String(eventData.id || "event").substring(0, 32),
              "mainImg": eventData.cover_image || "",
              "subtitle1": String(eventData.location?.split(',')[0] || "Venue").substring(0, 32),
              "logoImage": "https://mlcykgpvkqmqrfgbqcqd.supabase.co/storage/v1/object/public/site-assest/Nexus%20Events%20180x180%20(2).png",
              "providerName": "Nexus Events",
              "holderName": String(attendee?.name || attendee?.email || "Guest").substring(0, 64),
              "issueDate": timestamp,
              "reservationNumber": String(ticketId || "NXS-TRANS-001"),
              "user": String(attendee?.name || attendee?.email || "Guest").substring(0, 64),
              "startDate": new Date(eventData.start_date || timestamp).getTime(),
              "endDate": eventData.end_date ? new Date(eventData.end_date).getTime() : new Date(eventData.start_date || timestamp).getTime() + (3 * 60 * 60 * 1000),
              "person1": JSON.stringify({ person: [{ category: "Ticket", count: 1 }] }),
              "locations": JSON.stringify([{
                name: String(eventData.location?.split(',')[0] || "Venue").substring(0, 64),
                address: String(eventData.location || "Address TBD").substring(0, 64),
                lat: eventData.latitude || 19.0760,
                lng: eventData.longitude || 72.8777
              }]),
              "noticeDesc": JSON.stringify({ count: 1, info: [{ title: "TICKET INFO", content: ["Please show this QR code at the entrance."] }] }),
              "csInfo": "{\"email\":\"team@nxsevents.in\"}",
              "appLinkLogo": "https://mlcykgpvkqmqrfgbqcqd.supabase.co/storage/v1/object/public/site-assest/Nexus%20Events%20180x180%20(2).png",
              "appLinkName": "Nexus Events",
              "appLinkData": `https://www.nxsevents.in/event/${eventData.id}`,
              "bgColor": "#000000",
              "fontColor": "light",
              "barcode.value": String(ticketId || "NXS-SMSG-" + timestamp),
              "barcode.serialType": "QRCODE",
              "barcode.ptFormat": "QRCODESERIAL",
              "barcode.ptSubFormat": "QR_CODE"
            }
          }
        ]
      }
    };

    // 1. Import Keys
    const samsungPublicKey = await importX509(samsungCertPem, 'RSA-OAEP');
    const privateKey = await importPKCS8(partnerPrivateKeyPem, 'RS256');

    // 2. INNER JWE: Encrypt the payload
    const jwe = await new CompactEncrypt(new TextEncoder().encode(JSON.stringify(payload)))
      .setProtectedHeader({
        alg: 'RSA-OAEP',
        enc: 'A128GCM'
      })
      .encrypt(samsungPublicKey);

    // 3. OUTER JWS: Sign the JWE
    const cdata = await new CompactSign(new TextEncoder().encode(jwe))
      .setProtectedHeader({
        alg: 'RS256',
        typ: 'JWT',
        cty: 'CARD',
        ver: 3,
        certificateId: certificateId,
        partnerId: partnerId,
        utc: Date.now()
      })
      .sign(privateKey);

    return cdata;
  } catch (error) {
    console.error('Samsung Wallet Token Generation Error:', error);
    throw error;
  }
};
