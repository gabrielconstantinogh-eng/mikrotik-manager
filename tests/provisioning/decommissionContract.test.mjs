import {test} from 'node:test'
import assert from 'node:assert/strict'
import {confirmationFor,decommissionLabel} from '../../src/renderer/src/features/provisioning/components/decommissionContract.mjs'
test('confirmation is mode and reservation specific',()=>{assert.equal(confirmationFor('2','purge'),'EXCLUIR 2');assert.equal(confirmationFor('2','archive'),'ARQUIVAR 2');for(const id of ['0','02','2;bad','9223372036854775808'])assert.throws(()=>confirmationFor(id,'purge'));assert.throws(()=>confirmationFor('2','delete'))})
test('pending is not deletion; unknown is not completion',()=>{assert.match(decommissionLabel('pending'),/aguardando/);assert.match(decommissionLabel('purged'),/excluídos/);assert.equal(decommissionLabel('other'),'Estado não confirmado')})
