using System;
using System.Diagnostics;
using System.Runtime.CompilerServices;
class Kernel {
 const int Candidates=6763, Dimensions=12, Targets=64, Sweeps=80;
 static uint state=123456789;
 static int Next(){state=unchecked(1664525u*state+1013904223u);return (int)(state>>24)%121;}
 [MethodImpl(MethodImplOptions.NoInlining)]
 static int Err(int[] t,int[] a,int ink,int bound){
  int sum=0;
  for(int j=0;j<t.Length;j++){int d=t[j]-((a[j]*ink+128)>>8);sum+=d*d;if(sum>bound)break;}
  return sum;
 }
 static long Run(int[][] data,int[][] targets,int sweeps){
  long checksum=0;
  for(int s=0;s<sweeps;s++)foreach(var t in targets){
   int best=int.MaxValue;
   foreach(var a in data){int v=Err(t,a,224,best);if(v<best)best=v;}
   checksum+=best;
  }
  return checksum;
 }
 static void Main(){
  var data=new int[Candidates][];for(int i=0;i<Candidates;i++){data[i]=new int[Dimensions];for(int j=0;j<Dimensions;j++)data[i][j]=Next();}
  var targets=new int[Targets][];for(int i=0;i<Targets;i++){targets[i]=new int[Dimensions];for(int j=0;j<Dimensions;j++)targets[i][j]=Next();}
  Console.WriteLine("warmup "+Run(data,targets,2));
  for(int r=0;r<7;r++){var sw=Stopwatch.StartNew();long checksum=Run(data,targets,Sweeps);sw.Stop();Console.WriteLine("round "+r+" ms "+sw.Elapsed.TotalMilliseconds.ToString("F3",System.Globalization.CultureInfo.InvariantCulture)+" checksum "+checksum);}
 }
}
