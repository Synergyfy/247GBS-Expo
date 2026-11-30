// test-mcom-mesh.mjs — Zero-dependency MCOM Mesh & Auth Smoke Test
const MCOM_URL = process.env.MCOM_SOLUTIONS_URL || 'http://localhost:3010';
const CLIENT_ID = process.env.MCOM_CLIENT_ID || '247gbs';
const CLIENT_SECRET = process.env.MCOM_CLIENT_SECRET || '<MCOM_CLIENT_SECRET>';
const TARGET_PEER = 'mcom-rewards';

console.log('\n🔍 [1/3] Testing Ecosystem Discovery at ' + MCOM_URL + '...');
try {
  const discRes = await fetch(MCOM_URL + '/api/v1/ecosystem/discovery');
  const discovery = await discRes.json();
  console.log('✅ Discovery OK! Issuer:', discovery.issuer, '| Signing Alg:', discovery.signing_alg);

  console.log('\n🔑 [2/3] Requesting RS256 Service Token for audience "' + TARGET_PEER + '"...');
  const basicAuth = Buffer.from(CLIENT_ID + ':' + CLIENT_SECRET).toString('base64');
  const tokenRes = await fetch(MCOM_URL + '/api/v1/auth/service-token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Basic ' + basicAuth,
    },
    body: JSON.stringify({
      grant_type: 'client_credentials',
      audience: TARGET_PEER,
      scope: 'profile',
    }),
  });

  const tokenData = await tokenRes.json();
  if (!tokenRes.ok) {
    console.error('❌ Service Token Failed (' + tokenRes.status + '):', tokenData);
    console.log('💡 HINT: If 403 Forbidden, check if "' + TARGET_PEER + '" is in your Allowed Audiences in MCOM Console.');
  } else {
    console.log('✅ Service Token Minted Successfully!');
    console.log('   - Type:', tokenData.token_type);
    console.log('   - Expires In:', tokenData.expires_in + 's');
    console.log('   - Token Preview:', tokenData.access_token.substring(0, 32) + '...');

    console.log('\n🌐 [3/3] Fetching Ecosystem Peer Directory...');
    const peerRes = await fetch(MCOM_URL + '/api/v1/ecosystem/services');
    const peers = await peerRes.json();
    console.log('✅ Connected to Ecosystem Mesh! Total active peer services registered:', peers.length);
    console.log('   Peers found:', peers.map(p => p.clientId).join(', '));
  }
} catch (err) {
  console.error('❌ Connectivity test failed:', err.message);
}
