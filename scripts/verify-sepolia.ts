import {readPublicProof} from '../src/lib/publicProof';

try {
 const proof=await readPublicProof();
 console.log(JSON.stringify(proof,null,2));
} catch(error) {
 console.error('Verification failed:',error instanceof Error?error.message:error);
 process.exitCode=1;
}
