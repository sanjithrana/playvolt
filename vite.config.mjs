export default {
 server:{proxy:Object.fromEntries(['/api','/play','/covers'].map(p=>[p,'http://127.0.0.1:5174']))}
}
