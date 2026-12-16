use std::time::Instant;
const CANDIDATES:usize=6763;
const DIMS:usize=12;
const TARGETS:usize=64;
const SWEEPS:usize=80;
fn next(state:&mut u32)->i32 {*state=state.wrapping_mul(1664525).wrapping_add(1013904223);((*state>>24)%121) as i32}
#[inline(never)]
fn err(t:&[i32],a:&[i32],ink:i32,bound:i32)->i32 {
 let mut sum=0;
 for j in 0..t.len(){let d=t[j]-((a[j]*ink+128)>>8);sum+=d*d;if sum>bound{break}}
 sum
}
fn run(data:&[Vec<i32>],targets:&[Vec<i32>],sweeps:usize)->i64{
 let mut checksum=0;
 for _ in 0..sweeps {for t in targets {let mut best=i32::MAX;for a in data {let v=err(t,a,224,best);if v<best{best=v}}checksum+=best as i64}}
 checksum
}
fn main(){
 let mut state=123456789;
 let data:Vec<Vec<i32>>=(0..CANDIDATES).map(|_|(0..DIMS).map(|_|next(&mut state)).collect()).collect();
 let targets:Vec<Vec<i32>>=(0..TARGETS).map(|_|(0..DIMS).map(|_|next(&mut state)).collect()).collect();
 println!("warmup {}",run(&data,&targets,2));
 for r in 0..7 {let now=Instant::now();let checksum=run(&data,&targets,SWEEPS);println!("round {} ms {:.3} checksum {}",r,now.elapsed().as_secs_f64()*1000.0,checksum);}
}
