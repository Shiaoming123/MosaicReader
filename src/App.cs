using System;
using System.IO;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Linq;
using System.Collections.Generic;
using System.Windows.Forms;
using System.Threading.Tasks;
using System.Runtime.InteropServices;
using System.Diagnostics;

[assembly:System.Reflection.AssemblyTitle("MosaicReader")]
[assembly:System.Reflection.AssemblyVersion("0.5.0.0")]
[assembly:System.Reflection.AssemblyInformationalVersion("0.5.0-preview")]

static class Theme {
 public static Color ink=Color.FromArgb(31,31,29),muted=Color.FromArgb(105,105,100),accent=Color.FromArgb(29,29,27),soft=Color.FromArgb(235,235,231),edge=Color.FromArgb(226,226,222),paper=Color.FromArgb(247,247,245);
 public static float scale=1;
 public static int D(float x){return (int)Math.Round(x*scale);}
 static Dictionary<string,Font> fonts=new Dictionary<string,Font>();
 public static Font F(int n,bool bold=false){string k=I18n.Language+"/"+scale.ToString("0.00")+"/"+n+"/"+bold;if(!fonts.ContainsKey(k))fonts[k]=new Font(I18n.FontName,D(n),bold?FontStyle.Bold:FontStyle.Regular,GraphicsUnit.Pixel);return fonts[k];}
 public static void Box(Graphics g,Rectangle b,Color fill,int radius,Color? border=null){
 int r=D(radius)*2;if(b.Width<r||b.Height<r)return;
 using(var p=new GraphicsPath()){p.AddArc(b.X,b.Y,r,r,180,90);p.AddArc(b.Right-r,b.Y,r,r,270,90);p.AddArc(b.Right-r,b.Bottom-r,r,r,0,90);p.AddArc(b.X,b.Bottom-r,r,r,90,90);p.CloseFigure();
 g.SmoothingMode=SmoothingMode.AntiAlias;using(var brush=new SolidBrush(fill))g.FillPath(brush,p);if(border.HasValue)using(var pen=new Pen(border.Value))g.DrawPath(pen,p);}
 }
 public static void Text(Graphics g,string s,Rectangle b,int n,Color c,bool bold=false,bool center=false){
 TextRenderer.DrawText(g,I18n.T(s),F(n,bold),b,c,TextFormatFlags.NoPadding|TextFormatFlags.NoPrefix|TextFormatFlags.VerticalCenter|TextFormatFlags.EndEllipsis|TextFormatFlags.SingleLine|(center?TextFormatFlags.HorizontalCenter:0));}
}
class ActionButton:Button {
 public int style;bool over;
 public ActionButton(string s,int kind,Action action){Text=s;style=kind;Cursor=Cursors.Hand;FlatStyle=FlatStyle.Flat;FlatAppearance.BorderSize=0;Click+=delegate{action();};SetStyle(ControlStyles.UserPaint|ControlStyles.OptimizedDoubleBuffer,true);}
 protected override void OnMouseEnter(EventArgs e){over=true;Invalidate();base.OnMouseEnter(e);}
 protected override void OnMouseLeave(EventArgs e){over=false;Invalidate();base.OnMouseLeave(e);}
 protected override void OnPaint(PaintEventArgs e){
 var g=e.Graphics;bool hi=over&&Enabled;
 var bg=style==1?(hi?Color.FromArgb(65,65,61):Theme.accent):hi?Theme.soft:style==2?BackColor:Color.White;
 Theme.Box(g,new Rectangle(0,0,Width-1,Height-1),Enabled?bg:Theme.paper,8,Focused?Theme.accent:style==0?Theme.edge:(Color?)null);
 Theme.Text(g,Text,ClientRectangle,14,!Enabled?Theme.muted:style==1?Color.White:hi?Theme.accent:Theme.ink,style==1,true);}
}
class Surface:Panel{public Surface(){DoubleBuffered=true;}}
class ReaderWindow:Form {
 int D(float n){return Theme.D(n);}
 readonly Surface preview=new Surface(),textArea=new Surface(),words=new Surface();
 readonly Label status=new Label();
 readonly ToolTip tips=new ToolTip{AutoPopDelay=20000,InitialDelay=400};
 readonly TextBox edit=new TextBox();
 readonly ComboBox recognition=new ComboBox{DropDownStyle=ComboBoxStyle.DropDownList};
 int lastRecognition;bool changingRecognition;
 static readonly string[] recognitionCodes={"zh","tw","ja","ko","latin"};
 readonly Surface candidates=new Surface();
 ActionButton open,paste,help,clear,copy,undo,reset,zoomIn,zoomOut,fit,apply,info,language;
 List<Line> lines=new List<Line>();List<char[]> corrected=new List<char[]>();
 Stack<Tuple<int,int,char>> history=new Stack<Tuple<int,int,char>>();
 readonly Task<Engine> init;Bitmap image;bool busy;int row,col;
 string name="",metrics="",hint="";float zoom=1;Point pan,start;bool dragging;
 Rectangle left,right;RectangleF shown;int cw,lh,per;
 bool Has{get{return lines.Count>0;}}
 string Output{get{return string.Join(Environment.NewLine,corrected.Select(a=>new string(a)));}}
 ActionButton Add(string label,int kind,Action action){var b=new ActionButton(label,kind,action);Controls.Add(b);return b;}
 void Pos(Control c,int x,int y,int w,int h){c.SetBounds(x,y,D(w),D(h));}
 void ShowLanguages(){
 var menu=new ContextMenuStrip{Font=Theme.F(14)};
 for(int i=0;i<I18n.Codes.Length;i++){string code=I18n.Codes[i];var item=new ToolStripMenuItem(I18n.Names[i]){Checked=I18n.Language==code};
 item.Click+=delegate{SetLanguage(code);};menu.Items.Add(item);}
 menu.Closed+=delegate{if(!IsDisposed)BeginInvoke(new Action(menu.Dispose));};menu.Show(language,new Point(0,-menu.PreferredSize.Height));
 }
 public void SetLanguage(string code){
 if(!I18n.Codes.Contains(code))return;I18n.Language=code;
 language.Text=I18n.Name+" ▾";Text=I18n.T("MosaicReader   ·   离线文字识别");
 Font=Theme.F(14);status.Font=Theme.F(13);edit.Font=Theme.F(17);
 edit.AccessibleName=I18n.T("输入替换字");
 foreach(Control c in Controls)if(c is ActionButton)c.AccessibleName=I18n.T(c.Text);
 status.Text=I18n.T(statusSource);tips.SetToolTip(status,status.Text);LayoutUI();Invalidate(true);
 }
 public ReaderWindow(){
 Icon=Icon.ExtractAssociatedIcon(typeof(ReaderWindow).Assembly.Location);
 using(var g=CreateGraphics())Theme.scale=Math.Min(g.DpiX/96f,Math.Max(1f,Math.Min(Screen.FromControl(this).WorkingArea.Width/890f,Screen.FromControl(this).WorkingArea.Height/630f)));
 SuspendLayout();DoubleBuffered=true;AutoScaleMode=AutoScaleMode.None;Font=Theme.F(14);Text=I18n.T("MosaicReader   ·   离线文字识别");BackColor=Theme.paper;ForeColor=Theme.ink;
 StartPosition=FormStartPosition.CenterScreen;MinimumSize=new Size(D(860),D(610));var area=Screen.FromControl(this).WorkingArea;ClientSize=new Size(Math.Min(D(1080),area.Width-40),Math.Min(D(700),area.Height-70));
 open=Add("打开图片",1,Choose);paste=Add("粘贴图片",0,Paste);help=Add("使用说明",2,Help);
 clear=Add("清空",2,delegate{if(!busy&&Confirm()){ResetView();Say("已清空");}});
 copy=Add("复制全文",1,Copy);undo=Add("撤销",2,Undo);reset=Add("还原",2,delegate{if(Has&&Confirm()){Corrected();SelectAt(0,0);}});
 zoomIn=Add("＋",0,()=>Zoom(1.25f));zoomOut=Add("－",0,()=>Zoom(.8f));fit=Add("适应",0,()=>Zoom(0));info=Add("匹配详情",2,Details);
 apply=Add("替换",0,Replace);
 language=Add(I18n.Name+" ▾",2,ShowLanguages);
 recognition.Items.AddRange(new object[]{"简体中文","繁體中文 β","日本語 β","한국어 β","English · mono β"});
 recognition.SelectedIndex=0;recognition.AccessibleName="Recognition script / 识别文字";Controls.Add(recognition);
 recognition.SelectedIndexChanged+=delegate{
  if(changingRecognition)return;
  if(image!=null&&!Confirm()){changingRecognition=true;recognition.SelectedIndex=lastRecognition;changingRecognition=false;return;}
  lastRecognition=recognition.SelectedIndex;if(image!=null&&!busy)LoadImage(image,name,true);
 };
 Controls.AddRange(new Control[]{preview,textArea,status,edit});
 status.ForeColor=Theme.muted;status.TextAlign=ContentAlignment.MiddleLeft;status.AutoEllipsis=true;status.Font=Theme.F(13);
 edit.MaxLength=1;edit.Font=Theme.F(17);edit.TextAlign=HorizontalAlignment.Center;edit.AccessibleName=I18n.T("输入替换字");edit.KeyDown+=(s,e)=>{if(e.KeyCode==Keys.Enter){Replace();e.SuppressKeyPress=true;}};
 candidates.BackColor=Color.White;Controls.Add(candidates);candidates.Cursor=Cursors.Hand;
 candidates.Paint+=(s,e)=>{if(!Has)return;int step=candidates.Width/10;
 string opts=lines[row].options[col];for(int i=0;i<Math.Min(10,opts.Length);i++){char c=opts[i];bool selected=c==corrected[row][col];var rect=new Rectangle(i*step,0,step-D(5),candidates.Height-1);
 Theme.Box(e.Graphics,rect,selected?Theme.ink:Theme.paper,7);
 Theme.Text(e.Graphics,c==' '?"␣":c.ToString(),rect,18,selected?Color.White:Theme.ink,false,true);}};
 candidates.MouseClick+=(s,e)=>{int i=e.X/(candidates.Width/10);if(Has&&i>=0&&i<Math.Min(10,lines[row].options[col].Length))Change(lines[row].options[col][i]);};
 textArea.AutoScroll=true;textArea.BackColor=Color.White;textArea.Controls.Add(words);words.BackColor=Color.White;
 words.Paint+=DrawWords;words.MouseDown+=(s,e)=>Pick(e.X,e.Y);words.Cursor=Cursors.Hand;
 preview.BackColor=Theme.paper;preview.Paint+=DrawImage;preview.MouseWheel+=(s,e)=>Zoom(e.Delta>0?1.25f:.8f);
 preview.MouseDown+=(s,e)=>{if(image==null){Choose();return;}start=e.Location;dragging=true;preview.Capture=true;};
 preview.MouseMove+=(s,e)=>{if(dragging&&zoom>1){pan.Offset(e.X-start.X,e.Y-start.Y);start=e.Location;preview.Invalidate();}};
 preview.MouseUp+=(s,e)=>{dragging=false;preview.Capture=false;};
 preview.MouseDoubleClick+=(s,e)=>Zoom(0);
 AllowDrop=true;DragEnter+=(s,e)=>{if(!busy&&e.Data.GetDataPresent(DataFormats.FileDrop))e.Effect=DragDropEffects.Copy;};
 DragDrop+=(s,e)=>{var paths=e.Data.GetData(DataFormats.FileDrop) as string[];if(paths!=null&&paths.Length>0)Open(paths[0]);};
 Resize+=delegate{LayoutUI();};FormClosing+=(s,e)=>{if(e.CloseReason==CloseReason.UserClosing&&!Confirm())e.Cancel=true;};
 FormClosed+=delegate{var old=image;image=null;if(old!=null)old.Dispose();tips.Dispose();};
 init=Task.Run(()=>new Engine());Shown+=Ready;
 ResumeLayout();LayoutUI();RefreshState();Say("正在准备本地字库…");
 }
 async void Ready(object s,EventArgs e){try{await init;if(!IsDisposed&&!busy&&image==null)Say("仅在本机处理   ·   Ctrl + O 打开图片，Ctrl + V 粘贴图片");}catch(Exception ex){if(!IsDisposed)Say(ex.Message);}}
 void LayoutUI(){
 int w=ClientSize.Width,h=ClientSize.Height,x=D(26),gap=D(18),split=(int)((w-2*x-gap)*.455);
 left=new Rectangle(x,D(88),split,h-D(146));right=new Rectangle(left.Right+gap,left.Y,w-x-left.Right-gap,left.Height);
 recognition.SetBounds(D(255),D(29),D(154),D(32));
 Pos(open,w-x-D(104),D(25),104,38);Pos(paste,open.Left-D(118),open.Top,106,38);Pos(help,paste.Left-D(102),open.Top,92,38);
 Pos(clear,left.Right-D(74),left.Top+D(14),58,32);
 preview.Bounds=new Rectangle(x+D(17),left.Top+D(60),split-D(34),left.Height-D(126));
 Pos(zoomIn,left.Right-D(54),left.Bottom-D(49),36,32);Pos(fit,zoomIn.Left-D(76),zoomIn.Top,70,32);Pos(zoomOut,fit.Left-D(42),fit.Top,36,32);
 Pos(copy,right.Right-D(119),right.Top+D(14),100,36);Pos(undo,copy.Left-D(65),copy.Top,60,36);Pos(reset,undo.Left-D(62),copy.Top,60,36);
 textArea.Bounds=new Rectangle(right.X+D(20),right.Y+D(72),right.Width-D(40),right.Height-D(267));
 int cy=right.Bottom-D(139),cx=right.Left+D(20),step=(right.Width-D(36))/10;
 candidates.SetBounds(cx,cy,step*10,D(40));
 Pos(edit,cx+D(78),cy+D(67),48,32);Pos(apply,edit.Right+D(8),cy+D(63),82,36);Pos(info,right.Right-D(115),apply.Top,96,36);
 status.Bounds=new Rectangle(x,h-D(49),w-2*x-D(134),D(38));Pos(language,w-x-D(128),h-D(49),128,38);
 foreach(Control b in Controls)if(b is ActionButton)b.BackColor=b.Top<left.Top?Theme.paper:Color.White;
 SizeWords();Invalidate();preview.Invalidate();}
 void T(Graphics g,string s,int x,int y,int w,int h,int n,Color color,bool bold=false){Theme.Text(g,s,new Rectangle(x,y,w,D(h)),n,color,bold);}
 protected override void OnPaint(PaintEventArgs e){
 base.OnPaint(e);var g=e.Graphics;int x=left.Left;
 // The same four-column mark as the web app.
 for(int i=0;i<12;i++){
  int a=i%4,b=i/4;
  int alpha=a==0||a==3||b==1?255:i==1||i==10?140:64;
  Theme.Box(g,new Rectangle(x+D(10*a),D(29+10*b),D(8),D(8)),Color.FromArgb(alpha,Theme.accent),1);
 }
 T(g,"MosaicReader",x+D(51),D(20),D(184),46,23,Theme.ink,true);
 T(g,"离线版",x+D(52),D(59),D(145),20,11,Theme.muted);
 foreach(var b in new[]{left,right})Theme.Box(g,b,Color.White,15,Theme.edge);
 T(g,"原图",x+D(20),left.Top+D(13),D(55),36,17,Theme.ink,true);
 T(g,name,x+D(88),left.Top+D(14),left.Width-D(167),36,13,Theme.muted);
 T(g,"识别结果",right.X+D(20),right.Y+D(14),D(115),36,17,Theme.ink,true);
 if(image!=null)T(g,image.Width+" × "+image.Height+" px",left.X+D(20),fit.Top,left.Width-D(195),32,13,Theme.muted);
 if(!Has){T(g,busy?"正在匹配字形…":hint.Length>0?"暂时无法识别":"等待导入图片",right.X+D(23),right.Y+D(89),right.Width-D(46),38,20,Theme.ink,true);
 TextRenderer.DrawText(g,I18n.T(hint.Length>0?hint:"识别后，点击文字即可查看候选并校正。"),Theme.F(14),new Rectangle(right.X+D(23),right.Y+D(143),right.Width-D(46),D(120)),Theme.muted,TextFormatFlags.WordBreak|TextFormatFlags.NoPadding);return;}
 int cy=right.Bottom-D(188);using(var p=new Pen(Theme.edge))g.DrawLine(p,right.Left+D(20),cy,right.Right-D(20),cy);
 T(g,"候选字",right.X+D(20),cy+D(6),D(83),40,15,Theme.ink,true);
 T(g,string.Format(I18n.T("第 {0} 行   /   第 {1} 字     ·     点击替换"),row+1,col+1),right.X+D(100),cy+D(6),right.Width-D(115),40,12,Theme.muted);
 T(g,"手动改字",right.X+D(20),apply.Top,D(72),36,14,Theme.muted);}
 void DrawImage(object sender,PaintEventArgs e){
 var g=e.Graphics;int w=preview.Width,h=preview.Height;
 if(image==null){
 int x=w/2,y=h/2-D(69);
 using(var pen=new Pen(Theme.accent,D(2))){g.SmoothingMode=SmoothingMode.AntiAlias;g.DrawRectangle(pen,x-D(21),y,D(42),D(34));g.DrawEllipse(pen,x+D(6),y+D(6),D(6),D(6));g.DrawLines(pen,new[]{new Point(x-D(20),y+D(27)),new Point(x-D(8),y+D(14)),new Point(x+D(2),y+D(24)),new Point(x+D(7),y+D(19)),new Point(x+D(20),y+D(31))});}
 Theme.Text(g,"拖入截图或点击选择",new Rectangle(0,y+D(51),w,D(34)),17,Theme.ink,true,true);
 Theme.Text(g,"也可使用 Ctrl + V 粘贴",new Rectangle(0,y+D(88),w,D(28)),14,Theme.muted,false,true);return;}
 float scale=Math.Min((float)w/image.Width,(float)h/image.Height)*zoom;
 float a=scale*image.Width,b=scale*image.Height;
 int mx=Math.Max(0,(int)(a-w)/2),my=Math.Max(0,(int)(b-h)/2);
 pan.X=Math.Max(-mx,Math.Min(mx,pan.X));pan.Y=Math.Max(-my,Math.Min(my,pan.Y));
 shown=new RectangleF((w-a)/2+pan.X,(h-b)/2+pan.Y,a,b);
 g.InterpolationMode=InterpolationMode.NearestNeighbor;g.PixelOffsetMode=PixelOffsetMode.Half;
 g.DrawImage(image,shown,new RectangleF(0,0,image.Width,image.Height),GraphicsUnit.Pixel);
 if(Has){var l=lines[row];using(var p=new Pen(Theme.accent,D(2)))g.DrawRectangle(p,shown.X+(l.x+(l.offsets==null?l.step*col:l.offsets[col]))*scale,shown.Y+l.y*scale,(l.offsets==null?l.step:l.offsets[col+1]-l.offsets[col])*scale,l.grid*l.rows*scale);}
 }
 void Zoom(float factor){zoom=factor==0?1:Math.Max(1,Math.Min(10,zoom*factor));fit.Text=zoom==1?"适应":zoom.ToString("0.#")+"×";preview.Invalidate();}
 int Wrap(int i){return (lines[i].n+per-1)/per;}
 void SizeWords(){cw=D(27);lh=D(41);per=Math.Max(1,(textArea.Width-SystemInformation.VerticalScrollBarWidth)/cw);
 words.Size=new Size(per*cw,Math.Max(1,Enumerable.Range(0,lines.Count).Sum(i=>Wrap(i))*lh));words.Invalidate();}
 void DrawWords(object sender,PaintEventArgs e){
 int y=0;for(int i=0;i<lines.Count;i++){for(int j=0;j<lines[i].n;j++){
 var b=new Rectangle(j%per*cw,y+j/per*lh+D(3),cw-D(1),lh-D(6));
 if(!e.ClipRectangle.IntersectsWith(b))continue;
 bool active=row==i&&col==j,changed=corrected[i][j]!=lines[i].text[j];
 if(active)Theme.Box(e.Graphics,b,Theme.accent,6);
 Theme.Text(e.Graphics,corrected[i][j].ToString(),b,20,active?Color.White:changed?Theme.accent:Theme.ink,changed,true);
 if(changed){using(var p=new Pen(active?Color.White:Theme.ink,D(2)))e.Graphics.DrawLine(p,b.Left+D(5),b.Bottom-D(3),b.Right-D(5),b.Bottom-D(3));}else if(lines[i].raw[j]!=lines[i].text[j])using(var brush=new SolidBrush(active?Color.White:changed?Theme.accent:Theme.muted))e.Graphics.FillEllipse(brush,b.X+cw/2-2,b.Bottom-D(5),4,4);
 }y+=Wrap(i)*lh;}}
 void Pick(int x,int y){if(!Has||x<0||y<0)return;for(int i=0;i<lines.Count;i++){if(y<Wrap(i)*lh){int j=y/lh*per+x/cw;if(j<lines[i].n)SelectAt(i,j);return;}y-=Wrap(i)*lh;}}
 void SelectAt(int i,int j){row=i;col=j;edit.Clear();RefreshState();words.Focus();
 int y=(Enumerable.Range(0,row).Sum(a=>Wrap(a))+col/per)*lh;
 int top=-textArea.AutoScrollPosition.Y;
 if(y<top||y+lh>top+textArea.Height)textArea.AutoScrollPosition=new Point(0,Math.Max(0,y-textArea.Height/2));
 if(zoom>1&&image!=null){float scale=zoom*Math.Min((float)preview.Width/image.Width,(float)preview.Height/image.Height);
 pan=new Point((int)((image.Width/2-lines[i].x-(lines[i].offsets==null?lines[i].step*(j+.5f):(lines[i].offsets[j]+lines[i].offsets[j+1])*.5f))*scale),(int)((image.Height/2-lines[i].y-lines[i].rows*lines[i].grid*.5)*scale));}}
 void RefreshState(){
 open.Enabled=paste.Enabled=recognition.Enabled=!busy;clear.Visible=image!=null&&!busy;
 zoomIn.Visible=zoomOut.Visible=fit.Visible=image!=null;
 textArea.Visible=edit.Visible=apply.Visible=undo.Visible=reset.Visible=info.Visible=Has;
 copy.Enabled=Has;undo.Enabled=history.Count>0;reset.Enabled=Dirty();
 preview.Cursor=image==null?Cursors.Hand:Cursors.SizeAll;
 candidates.Visible=Has;candidates.Invalidate();
 if(Has)Say(metrics+(Dirty()?"    ·    已修订":"")+"    ·    小点表示像素首选不同");
 words.Invalidate();preview.Invalidate();Invalidate();}
 string statusSource="";void Say(string s){statusSource=s;status.Text=I18n.T(s);tips.SetToolTip(status,status.Text);}
 bool Dirty(){return Has&&corrected.Where((a,i)=>new string(a)!=lines[i].text).Any();}
 bool Confirm(){return !Dirty()||MessageBox.Show(this,I18n.T("放弃本次手动修改？"),I18n.T("确认操作"),MessageBoxButtons.YesNo,MessageBoxIcon.Question)==DialogResult.Yes;}
 void Change(char ch){if(!Has||ch==corrected[row][col])return;history.Push(Tuple.Create(row,col,corrected[row][col]));corrected[row][col]=ch;SelectAt(row,col);}
 void Replace(){if(edit.Text.Length==1&&!char.IsSurrogate(edit.Text[0])&&!char.IsControl(edit.Text[0]))Change(edit.Text[0]);else Say("请在输入框里填入一个字。");}
 void Undo(){if(history.Count==0)return;var a=history.Pop();corrected[a.Item1][a.Item2]=a.Item3;SelectAt(a.Item1,a.Item2);}
 void Corrected(){history.Clear();corrected=lines.Select(l=>l.text.ToCharArray()).ToList();}
 void Copy(){if(!Has)return;try{Clipboard.SetText(Output);Say("已复制当前全文，保留识别时的换行。");}catch{Say("剪贴板暂时不可用，请重试。");}}
 void Help(){MessageBox.Show(this,I18n.T("help"),I18n.T("使用说明"));}
 void Details(){if(!Has)return;using(var f=new Form{Text=I18n.T("初始推测与像素候选"),Size=new Size(D(660),D(540)),StartPosition=FormStartPosition.CenterParent,Font=Font}){
 f.Controls.Add(new TextBox{Multiline=true,ReadOnly=true,BackColor=Color.White,Dock=DockStyle.Fill,ScrollBars=ScrollBars.Vertical,Text=string.Join("\r\n",lines.Select(l=>I18n.Detail(l.ToString())))});f.ShowDialog(this);}}
 protected override bool ProcessCmdKey(ref Message m,Keys keys){
 if(keys==(Keys.Control|Keys.O)){Choose();return true;}
 if(!edit.Focused){
 if(keys==(Keys.Control|Keys.V)){Paste();return true;}
 if(keys==(Keys.Control|Keys.C)){Copy();return true;}
 if(keys==(Keys.Control|Keys.Z)){Undo();return true;}
 if(Has&&keys==Keys.Left){if(col>0)SelectAt(row,col-1);else if(row>0)SelectAt(row-1,lines[row-1].n-1);return true;}
 if(Has&&keys==Keys.Right){if(col+1<lines[row].n)SelectAt(row,col+1);else if(row+1<lines.Count)SelectAt(row+1,0);return true;}}
 return base.ProcessCmdKey(ref m,keys);}
 void ResetView(){if(image!=null)image.Dispose();image=null;name=hint="";lines.Clear();Corrected();Zoom(0);pan=Point.Empty;RefreshState();}
 void Choose(){if(busy)return;using(var d=new OpenFileDialog{Filter=I18n.T("图片|*.png;*.bmp;*.jpg;*.jpeg|所有文件|*.*")})if(d.ShowDialog()==DialogResult.OK)Open(d.FileName);}
 void Paste(){if(busy)return;try{using(var src=Clipboard.GetImage()){if(src==null){Say("剪贴板中没有图片。");return;}LoadImage(src,"剪贴板");}}catch{Say("无法读取剪贴板。");}}
 public void Open(string path){if(busy)return;try{using(var src=Image.FromFile(path))LoadImage(src,Path.GetFileName(path));}catch{Say("打开失败，请检查文件格式。");}}
 async void LoadImage(Image src,string file,bool confirmed=false){
 if((long)src.Width*src.Height>16000000){Say("请先将图片裁到 1600 万像素以内。");return;}
 if(!confirmed&&!Confirm())return;
 try{var b=new Bitmap(src);if(image!=null)image.Dispose();busy=true;image=b;name=file.StartsWith("codex-clipboard-")?"剪贴板截图":file;hint="";lines.Clear();Corrected();edit.Clear();RefreshState();Zoom(0);pan=Point.Empty;preview.Invalidate();words.Invalidate();candidates.Invalidate();Invalidate();Say("正在分析图片…");
 string chosenScript=recognitionCodes[recognition.SelectedIndex];
 var sw=Stopwatch.StartNew();var engine=await init;if(IsDisposed)return;
 using(var working=new Bitmap(b)){
 var data=await Task.Run(()=>{engine.RecognitionScript=chosenScript;return engine.Run(working);});if(IsDisposed)return;
 if(data.Count==0||data[0].coarse){hint=data.Count==0?"没有找到支持的网格。请使用原尺寸截图，裁掉无关区域后重试。":data[0].text;Say(hint);return;}
 lines=data;Corrected();metrics=(lines.Any(l=>l.detail.StartsWith("Partial result"))?"部分行未识别   ·   ":"")+lines.Count+" 行   ·   "+lines.Sum(l=>l.n)+" 字位   ·   "+sw.ElapsedMilliseconds+" ms   ·   "+string.Join(" / ",lines.Select(l=>l.model+" · "+l.grid+"×"+l.grid).Distinct())+(lines.Any(l=>l.error>6)?"   ·   误差较大，请核对":"   ·   结果为推测");
 row=col=0;edit.Clear();SizeWords();textArea.AutoScrollPosition=Point.Empty;}}
 catch(MissingRecognitionFontException ex){if(!IsDisposed){hint="缺少识别字体"+" "+ex.Message;Say(hint);}}
 catch(Exception ex){if(!IsDisposed){hint=ex.Message;Say("分析失败");}}finally{busy=false;if(!IsDisposed){RefreshState();if(Has)words.Focus();}}}
 protected override void WndProc(ref Message m){
 const int WM_DPICHANGED=0x02E0;
 if(m.Msg==WM_DPICHANGED){
 float newScale=(m.WParam.ToInt32()&65535)/96f;
 if(newScale>0){Theme.scale=newScale;Font=Theme.F(14);status.Font=Theme.F(13);edit.Font=Theme.F(17);
 MinimumSize=new Size(D(860),D(610));
 var r=(NativeRect)Marshal.PtrToStructure(m.LParam,typeof(NativeRect));
 Bounds=Rectangle.FromLTRB(r.left,r.top,r.right,r.bottom);LayoutUI();Invalidate(true);}
 m.Result=IntPtr.Zero;return;
 }
 base.WndProc(ref m);
 }
 [StructLayout(LayoutKind.Sequential)]struct NativeRect{public int left,top,right,bottom;}
 [DllImport("shcore.dll")]static extern int SetProcessDpiAwareness(int awareness);
 [DllImport("user32.dll")]static extern bool SetProcessDPIAware();
 [STAThread]public static void Main(string[] args){
 try{SetProcessDpiAwareness(2);}catch{SetProcessDPIAware();}Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
 try{var win=new ReaderWindow();if(args.Length>0)win.Shown+=delegate{win.Open(args[0]);};Application.Run(win);}
 catch(Exception ex){MessageBox.Show(ex.Message,"MosaicReader");}}
}
