// Local development only. One fixed loopback port; each connection uses
// SSH with a fixed remote command and an explicitly supplied container ID.
// Requires SSH access authorized to docker exec on the lab VPS.
import net from 'node:net'
import {spawn} from 'node:child_process'
const [host,cid,...rest]=process.argv.slice(2)
if(rest.length||!/^[a-zA-Z0-9_-]+@[a-zA-Z0-9.-]+$/.test(host??'')||!/^[a-f0-9]{64}$/.test(cid??'')){
 console.error('Uso: node scripts/notification-lab-tunnel.mjs usuario@vps ID_CONTAINER');process.exit(1)
}
const children=new Set()
const sockets=new Set()
const server=net.createServer(socket=>{
 if(children.size>=6){socket.destroy();return}
 sockets.add(socket)
 const child=spawn('ssh',['-T','-o','BatchMode=yes','-o','ConnectTimeout=10','-o','StrictHostKeyChecking=yes','--',host,'docker','exec','-i','-e','LD_LIBRARY_PATH=/opt/mkm-lab-native','-u','mikrotik_manager',cid,'/usr/local/bin/mkm-lab-node','/opt/mkm-process-lab/tests/notifications/helpers/interactiveHttpBridge.js'],{stdio:['pipe','pipe','inherit']})
 children.add(child)
 socket.setTimeout(65000,()=>socket.destroy())
 socket.on('error',()=>socket.destroy())
 child.stdin.on('error',()=>socket.destroy())
 child.stdout.on('error',()=>socket.destroy())
 child.on('error',()=>socket.destroy())
 child.on('close',()=>{children.delete(child);socket.end()})
 socket.on('close',()=>{sockets.delete(socket);child.kill()})
 socket.pipe(child.stdin);child.stdout.pipe(socket)
})
server.on('error',e=>{console.error('Túnel indisponível:',e.code);process.exitCode=1})
server.listen(13001,'127.0.0.1',()=>console.log('MKM notification lab: http://127.0.0.1:13001'))
function stop(){for(const s of sockets)s.destroy();for(const c of children)c.kill();server.close()}
process.once('SIGINT',stop);process.once('SIGTERM',stop)
