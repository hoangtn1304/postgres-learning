try{
 const key='pg-run-'+location.pathname.split('/').pop()
 window.lessonProgress={widgetState:JSON.parse(localStorage.getItem(key)),async setWidgetState(s){localStorage.setItem(key,JSON.stringify(s))}}
}catch{}
