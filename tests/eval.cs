using System;using System.IO;using System.Drawing;using System.Reflection;using System.Diagnostics;
class V{
 [STAThread]static void Main(string[] args){var t=Assembly.LoadFrom(args[0]).GetType("Engine");var e=Activator.CreateInstance(t);var f=t.GetMethod("Run");Console.OutputEncoding=System.Text.Encoding.UTF8;
 foreach(string path in args[1].Split(','))using(var b=new Bitmap(path)){
 var sw=Stopwatch.StartNew();string s="",tag="";
 foreach(var l in (System.Collections.IEnumerable)f.Invoke(e,new object[]{b,7})){
 var ty=l.GetType();if(!(bool)ty.GetField("coarse").GetValue(l))s+=ty.GetField("text").GetValue(l);
 if(ty.GetField("model")!=null)tag+=ty.GetField("model").GetValue(l)+" "+Math.Round((double)ty.GetField("error").GetValue(l),2)+" / ";
 }
 Console.WriteLine(Path.GetFileName(path)+"\t"+s+"\t"+sw.ElapsedMilliseconds+"\t"+tag);}}}
