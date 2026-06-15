// Minimal shell-quote stub
exports.quote = function(args) {
  return args.map(function(a) {
    if (typeof a === 'object') return a.op;
    return /[^\w@%+=:,./-]/.test(a) ? "'" + a.replace(/'/g, "'\\''") + "'" : a;
  }).join(' ');
};

exports.parse = function(s) {
  var words = [];
  var i = 0;
  while (i < s.length) {
    while (i < s.length && /\s/.test(s[i])) i++;
    if (i >= s.length) break;
    var word = '';
    while (i < s.length && !/\s/.test(s[i])) {
      if (s[i] === '"') {
        i++;
        while (i < s.length && s[i] !== '"') word += s[i++];
        i++;
      } else if (s[i] === "'") {
        i++;
        while (i < s.length && s[i] !== "'") word += s[i++];
        i++;
      } else {
        word += s[i++];
      }
    }
    words.push(word);
  }
  return words;
};
