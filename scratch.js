const accounts = [
  { id: '1', account_number: '1234569473' },
  { id: '2', account_number: '6529021234567891' },
  { id: '3', account_number: '1367' },
  { id: '4', account_number: '9999' }
];

const fullText = "Here is some text XXXXXX9473 and also XXXXXXXXXXX1367 or 652902XXXXXXXX91 and XXXXXX without digits.";

let matchedAccounts = [];
const potentialMasks = fullText.match(/[0-9Xx]{6,}/g) || [];

for (const mask of potentialMasks) {
  if (!/\d/.test(mask)) continue;
  
  let matchedAccount = null;
  const pattern = '^' + mask.toUpperCase().replace(/X+/g, '.*') + '$';
  console.log('Testing mask:', mask, 'with pattern:', pattern);
  
  try {
     const regex = new RegExp(pattern);
     matchedAccount = accounts.find(a => a.account_number && regex.test(a.account_number.toUpperCase()));
  } catch(e) {}
  
  if (!matchedAccount) {
     const trailingDigits = mask.match(/[Xx]+(\d+)$/);
     if (trailingDigits) {
        const digits = trailingDigits[1];
        matchedAccount = accounts.find(a => a.account_number && a.account_number === digits);
     }
  }
  
  if (matchedAccount) {
    console.log('Matched:', matchedAccount.account_number);
  }
}
