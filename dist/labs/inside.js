const panel=document.querySelector('body > div')
const look=document.createElement('style')
look.textContent='body{min-height:0;display:block;background:#0d1828}body>div:first-child{width:100%;max-width:none;font-size:16px}body>div:first-child button{font-size:14px}body>div:first-child p{font-size:16px}body>div:first-child small{font-size:13px}@media(max-width:480px){body>div:first-child button{font-size:12px}body>div:first-child small{font-size:11px}}'
document.head.append(look)
const report=()=>parent.postMessage({labHeight:Math.ceil(panel.getBoundingClientRect().height)},'*')
new ResizeObserver(report).observe(panel)
report()
