import { networkInterfaces } from "node:os";
import { createServer } from "node:http";
import { randomBytes, X509Certificate } from "node:crypto";
import forge from "node-forge";

const pki = forge.pki;
function issue(name, keys, ip, parent) {
  const cert = pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = "01" + randomBytes(15).toString("hex");
  cert.validity.notBefore = new Date(Date.now() - 60000);
  cert.validity.notAfter = new Date(Date.now() + 7 * 86400000);
  cert.setSubject([{ name: "commonName", value: name }]);
  cert.setIssuer(
    parent ? parent.cert.subject.attributes : cert.subject.attributes,
  );
  cert.setExtensions(
    parent
      ? [
          { name: "basicConstraints", critical: true, cA: false },
          {
            name: "keyUsage",
            critical: true,
            digitalSignature: true,
            keyEncipherment: true,
          },
          { name: "extKeyUsage", serverAuth: true },
          { name: "subjectAltName", altNames: [{ type: 7, ip }] },
        ]
      : [
          {
            name: "basicConstraints",
            critical: true,
            cA: true,
            pathLenConstraint: 0,
          },
          {
            name: "keyUsage",
            critical: true,
            keyCertSign: true,
            cRLSign: true,
          },
          { name: "subjectKeyIdentifier" },
        ],
  );
  cert.sign(parent?.privateKey ?? keys.privateKey, forge.md.sha256.create());
  return cert;
}
export function localAddress() {
  const entries = Object.entries(networkInterfaces()).sort(
    ([a], [b]) => Number(/wi-fi/i.test(b)) - Number(/wi-fi/i.test(a)),
  );
  const addresses = entries.flatMap(([, list]) =>
    list
      .filter(
        (a) =>
          a.family === "IPv4" &&
          /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address),
      )
      .map((a) => a.address),
  );
  const ip = process.env.PHONE_IP || addresses[0];
  if (!addresses.includes(ip))
    throw Error(
      "Connect to a private Wi-Fi network. Set PHONE_IP to the laptop Wi-Fi IPv4 address if needed.",
    );
  return ip;
}
export function credentials(ip) {
  // Keep both keys in process memory only. The CA signing key is discarded after issuance.
  const root = pki.rsa.generateKeyPair(2048);
  const ca = issue(
    "Lunethorn Test " + randomBytes(3).toString("hex"),
    root,
    ip,
  );
  const host = pki.rsa.generateKeyPair(2048);
  const leaf = issue("Lunethorn LAN", host, ip, {
    cert: ca,
    privateKey: root.privateKey,
  });
  const certificate = new X509Certificate(pki.certificateToPem(ca));
  createServer((req, res) => {
    if (req.url !== "/lunethorn.cer") {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, {
      "Content-Type": "application/x-x509-ca-cert",
      "Cache-Control": "no-store",
    });
    res.end(certificate.raw);
  }).listen(8081, ip, () => {
    console.log(
      "Temporary test certificate only: http://" + ip + ":8081/lunethorn.cer",
    );
    console.log(
      certificate.subject,
      "\nVerify SHA-256 before trusting:\n" + certificate.fingerprint256,
    );
    console.log(
      "New certificate on each restart. Remove the test profile after testing.",
    );
  });
  return {
    cert: pki.certificateToPem(leaf),
    key: pki.privateKeyToPem(host.privateKey),
  };
}
