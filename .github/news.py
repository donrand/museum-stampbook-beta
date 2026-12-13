"""Generate factual notices from approved museum feeds, without republishing article text."""
from concurrent.futures import ThreadPoolExecutor
from datetime import date,datetime,timedelta,timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import urlsplit
import json,re,subprocess,sys,xml.etree.ElementTree as ET

JST=timezone(timedelta(hours=9))
FEEDS={
 "Q11468661": "https://www.yamagata-art-museum.or.jp/feed",
 "Q22118833": "https://www.sakata-art-museum.jp/feed",
 "Q7700648": "https://www.tenshin.museum.ibk.ed.jp/rss/rss10.xml",
 "Q11617518": "https://www.modernart.museum.ibk.ed.jp/rss/rss10.xml",
 "Q11581175": "https://mashiko-sankokan.net/feed/",
 "Q947907": "https://www.ghibli-museum.jp/index.xml",
 "Q11369635": "https://kume-museum.com/feed/",
 "Q2374140": "https://www.gotoh-museum.or.jp/feed/",
 "Q120767881": "https://www.seikado.or.jp/feed/",
 "Q28687423": "https://kurobe-city-art-museum.jp/feed/",
 "Q11287214": "https://www.ilf.jp/feed/",
 "Q78072490": "https://navam.jp/feed/",
 "Q61393839": "https://hokusai-kan.com/feed/",
 "Q85879363": "https://azumino.mt-museum.jp/feed/",
 "Q24863867": "https://morikazu-museum-tsukechi.jp/feed/",
 "Q843638": "https://www.moaart.or.jp/feed/",
 "Q109370453": "https://uehara-museum.or.jp/feed/",
 "Q17209860": "https://kampokan.com/feed/",
 "Q50375431": "https://nakka-art.jp/feed/",
 "Q11614836": "https://ashiya-museum.jp/feed",
 "Q11670668": "https://nariwa-museum.jp/feed/",
 "Q22661322": "https://hirayama-museum.or.jp/feed",
 "Q17223767": "https://hhmoa.jp/feed/",
 "Q4982385": "https://www.shimo-kouko.jp/feed/"
}
RULES=[
 ('展覧会','植物画展の作家在廊日','ボタニカルアート展作家在廊'),
 ('展覧会','山田恭子の植物画展','山田恭子ボタニカルアート展'),
 ('展覧会','特撮をテーマにした展示','特撮のDNA'),
 ('展覧会','次回企画展は編み・組み・縫い・織りの手仕事','次回企画展.*編み組み縫い織り'),
 ('展覧会','写真展の出品募集について','写真展.*公募'),
 ('展覧会','秋季展の出品作品を紹介','秋季展作品紹介'),
 ('展覧会','冬の展覧会の紹介','冬の展覧会'),
 ('イベント','オンラインで体験する色紙の絵付け','Webワークショップ.*ミニ色紙'),
 ('イベント','親子向け日本画ワークショップ','おやこで日本画体験'),
 ('イベント','学芸員のスライドトーク','スライドトーク'),
 ('イベント','人形劇フェスタの案内','人形劇フェスタ'),
 ('イベント','家族向けミュージアムプログラム','家族でわくわくミュージアム'),
 ('イベント','ものづくり体験の予約案内','ものづくり体験予約'),
 ('美術館','年末の開館情報','12月31日.*開館'),
 ('美術館','館内をオンラインで見学','バーチャル観峰館'),
 ('美術館','東京駅周辺の美術館共通券について','東京駅周辺美術館共通券'),
 ('美術館','館内のクリスマス特集','美術館のクリスマス'),
 ('美術館','中央ホールに新しいガラス作品','中央ホール.*新作.*ガラス'),
 ('美術館','美術館の活動日誌','美術館日誌'),
 ('美術館','書き初めの紹介','書き初め'),
 ('美術館','書道とユネスコ無形文化遺産','書道.*ユネスコ'),
 ('美術館','公式SNSの運用について','Instagram'),
 ('美術館','修学旅行の利用案内ページについて','修学旅行.*ページ'),
 ('美術館','不審なサイトへの注意喚起','不審なサイト|偽サイト'),
 ('美術館','展示替えと休館の案内','展示替.*休館'),
 ('美術館','臨時休館の案内','臨時休館'),
 ('美術館','年末年始の開館情報','年末年始|年末・年始'),
 ('美術館','開館日・休館日の案内','開館日|開館し|休館'),
 ('美術館','入館料の案内','入館無料|入館料|観覧料'),
 ('美術館','カフェの営業案内','カフェ|喫茶'),
 ('イベント','鑑賞会のレポート','鑑賞会.*(実施|開催しました)'),
 ('イベント','ギャラリートークの情報','ギャラリートーク|展示解説'),
 ('イベント','ワークショップの情報','ワークショップ|体験教室|体験講座'),
 ('イベント','講演会・講座の情報','講座|講演会|講習|セミナー'),
 ('イベント','コンサートの情報','コンサート|演奏会'),
 ('イベント','イベントの情報','フェスタ|フェスティバル|イベント|鑑賞会|ラーニング'),
 ('展覧会','次回展の案内','次回.*展|次の展覧会'),
 ('展覧会','開催中の展覧会に関する更新','現在の展覧会|開催中の展覧会'),
 ('展覧会','企画展の案内','企画展'),
 ('展覧会','特別展の案内','特別展'),
 ('展覧会','コレクション展の情報','常設展|収蔵品展|所蔵品展|コレクション展'),
 ('展覧会','展覧会に関するお知らせ','展覧会|展[「」【　、はのを]|展示|展$'),
 ('美術館','チケットの案内','チケット|入場券|入館券'),
 ('美術館','ショップの情報','ショップ|グッズ'),
 ('美術館','公式サイトの更新','ホームページ|サイト|ページ'),
 ('美術館','美術館からのお知らせ','.*')]
def allowed(url,feed):
    try:
        u=urlsplit(url)
        return (u.scheme=='https' and u.netloc==urlsplit(feed).netloc and
                len(url)<1024 and not re.search(r'[\s\\<>]|[\x00-\x1f]',url)
                and not re.search(r'\.(pdf|jpg|png|zip)($|\?)',url,re.I))
    except (ValueError,TypeError):return False

def parse(raw,feed,today):
    if b'<!DOCTYPE' in raw.upper():raise ValueError('DTD')
    doc=ET.fromstring(raw)
    if doc.tag.split('}')[-1] not in ('rss','RDF'):raise ValueError('RSS')
    rows={}
    for item in doc.findall('.//{*}item'):
        title=(item.findtext('{*}title') or '').strip()
        url=(item.findtext('{*}link') or '').strip()
        stamp=item.findtext('{*}pubDate') or item.findtext('{*}date') or ''
        if not title or re.search('hello world|サンプル|テスト投稿',title,re.I) or not allowed(url,feed):continue
        try:
            dt=datetime.fromisoformat(stamp.replace('Z','+00:00')) if re.match(r'^\d{4}-',stamp) else parsedate_to_datetime(stamp)
            if not dt.tzinfo:continue
            day=dt.astimezone(JST).date()
        except (ValueError,TypeError,OverflowError):continue
        if not 0<=(today-day).days<30:continue
        kind,topic=next((k,t) for k,t,p in RULES if re.search(p,title))
        if topic=='美術館からのお知らせ' and title!='お知らせ':continue
        rows.setdefault(url,dict(day=str(day),url=url,kind=kind,topic=topic))
    return list(rows.values())

def merge(old,new,today):
    return [x for x in (old if new is None else new) if 0<=(today-date.fromisoformat(x['day'])).days<30]

def validate(data):
    date.fromisoformat(data['updated'])
    assert set(data)=={'updated','items'} and len(data['items'])<=120
    for x in data['items']:
        assert set(x)=={'day','url','qid','kind','topic'}
        assert allowed(x['url'],FEEDS[x['qid']])
        assert (x['kind'],x['topic']) in [(k,t) for k,t,_ in RULES]
        assert 0<=(date.fromisoformat(data['updated'])-date.fromisoformat(x['day'])).days<30

def generate(path):
    today=datetime.now(JST).date()
    old=json.loads(path.read_text())['items'] if path.exists() else []
    def fetch(q):
        feed=FEEDS[q]
        try:
            raw=subprocess.check_output(['curl','-q','-fsS','--proto','=https','--max-time','18','--max-filesize','3000000',feed])
            return q,parse(raw,feed,today)
        except (subprocess.CalledProcessError,ET.ParseError,ValueError,LookupError):
            print('unavailable',q)
            return q,None
    with ThreadPoolExecutor(5) as pool:results=dict(pool.map(fetch,FEEDS))
    ok=sum(v is not None for v in results.values())
    if ok<max(1,len(FEEDS)//3):raise SystemExit('Insufficient sources, keeping previous snapshot')
    rows={}
    for q,new in results.items():
        for x in merge([v for v in old if v['qid']==q],new,today):
            rows.setdefault(x['url'],dict(x,qid=q))
    if not rows:raise SystemExit('No recent notices, retaining previous snapshot')
    data=dict(updated=str(today),items=sorted(rows.values(),key=lambda x:x['day'],reverse=True)[:120])
    validate(data)
    tmp=path.with_suffix('.tmp')
    tmp.write_text(json.dumps(data,ensure_ascii=False,indent=1)+'\n')
    tmp.replace(path)
    print('feeds',ok,'items',len(data['items']),'museums',len(set(x['qid'] for x in data['items'])))
if __name__=='__main__':generate(Path(sys.argv[1]))
