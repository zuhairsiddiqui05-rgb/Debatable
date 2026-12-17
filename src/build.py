import os,re
D=os.path.dirname(os.path.abspath(__file__));R=os.path.dirname(D)
rd=lambda p:open(os.path.join(D,p)).read()
head=rd('head.html');css=rd('extra.css')+rd('trivia.css');app=rd('app.js');cases=rd('cases.js');party=rd('party.js')
t=open(R+'/topics/topic-bank.js').read()
bank=t[t.index('const BANK=')+len('const BANK='):];bank=bank[:bank.index('\n};')+3].rstrip(';')
triv=rd('flags.js')+'\n'+open(R+'/topics/trivia-bank.js').read()+'\n'+rd('trivia.js')
assert '</script' not in (bank+cases+triv).lower()
SEARCH='A party game site with two halves. Gamemodes: red versus blue team debates in Jeopardy, three-topic or pick-for-your-opponent modes, with categories like sports, politics, food, video games, anime and superheroes, timed speeches, interruptions and a human or AI judge. Players can create or join a party with a code or QR code and follow along on their phones, picking roles such as red team, judge or jury. Courtroom: a mock trial game where a prosecution and defense team argue a crime case with exhibits and witnesses, raise objections, face a judge or jury, then see what really happened.'

def make(standalone):
  a=app.replace('/*@BANK@*/{}',bank).replace('/*@CASES@*/',cases).replace('/*@PARTY@*/',party).replace('/*@TRIVIA@*/',triv)
  a=a.replace('/*@STANDALONE@*/','const STANDALONE=%s;'%('true' if standalone else 'false'))
  vendor='<script>/* qrcode-generator 1.4.4, MIT, Kazuhiko Arase */\n'+rd('vendor/qrcode-1.4.4.js')+'</script>\n'
  if standalone:
    vendor+='<script>/* MQTT.js 5.10.1, MIT */\n'+rd('vendor/mqtt-5.10.1.min.js')+'</script>\n<script>\n'+rd('mqroom.js')+'</script>\n'
  body='''</style>
</head>
<body>
<claude-header>
  <button class="brand ghost" id="brand" type="button" style="padding:0;min-height:40px"><i></i>Debatetable</button>
  <div class="pills" id="pills" hidden><div class="pill r" data-g="score-red"><span id="nr0">Red</span><b id="sr">0</b></div><div class="pill b" data-g="score-blue"><span id="nb0">Blue</span><b id="sb">0</b></div></div>
  <select id="lookSel" aria-label="Look"><option value="clean">Clean</option><option value="broadcast">Broadcast</option><option value="playful">Playful</option><option value="minimal">Minimal</option></select>
  <button id="fs" class="ghost" type="button">Full screen</button>
  <button id="newg" type="button" hidden>Home</button>
  <button id="partyBtn" class="pri" type="button">Join / create a party</button>
</claude-header>
<main id="app"><p class="wrap muted" style="padding-top:40px">Loading the game…</p></main>
<div class="flash" id="flash"></div>
<div id="pmodal"></div>
'''+vendor+'''<script>
'''+a+'''
</script>
</body>
</html>
'''
  out=head+css+body
  if standalone:
    out=re.sub(r'<meta name="claude:search" content="[^"]*">\n?','<meta name="description" content="Debatetable: a party game of red vs blue debates and mock trials. Join on your phone with a code.">\n',out)
  else:
    out=re.sub(r'<meta name="claude:search" content="[^"]*">','<meta name="claude:search" content="%s">'%SEARCH,out)
  return out

if os.path.isdir(R+'/.git'):
  # Inside the GitHub repo: the public site (standalone build) goes straight to index.html at the root,
  # and the claude.ai artifact build goes to build/, which git ignores.
  open(R+'/index.html','w').write(make(True))
  os.makedirs(R+'/build',exist_ok=True)
  open(R+'/build/claude-artifact.html','w').write(make(False))
  print('built index.html (site) + build/claude-artifact.html')
else:
  open(R+'/index.html','w').write(make(False))
  os.makedirs(R+'/standalone',exist_ok=True)
  open(R+'/standalone/index.html','w').write(make(True))
  print('built claude + standalone')
