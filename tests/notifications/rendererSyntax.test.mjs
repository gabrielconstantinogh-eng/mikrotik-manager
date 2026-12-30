import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Linter} from 'eslint'
test('notification JSX and navigation parse',()=>{
 const linter=new Linter()
 const config=[{files:['**/*.jsx'],languageOptions:{ecmaVersion:'latest',sourceType:'module',parserOptions:{ecmaFeatures:{jsx:true}}}}]
 for(const filename of ['src/renderer/src/App.jsx','src/renderer/src/layouts/Sidebar.jsx','src/renderer/src/features/notifications/pages/Notificacoes.jsx','src/renderer/src/features/notifications/components/RecipientConfiguration.jsx','src/renderer/src/features/notifications/components/EnrollmentPanel.jsx']){
  const source=readFileSync(new URL('../../'+filename,import.meta.url),'utf8')
  assert.deepEqual(linter.verify(source,config,{filename,allowInlineConfig:false}),[])
 }
})
