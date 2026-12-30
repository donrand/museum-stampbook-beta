"""Fail when published links are about to disappear. Runs weekly on GitHub as .github/expiry.py."""
import json,sys
from collections import Counter
from datetime import date,datetime,timedelta,timezone

def soon(guide,today,days):
    limit=(date.fromisoformat(today)+timedelta(days=days)).isoformat()
    return dict(sorted(Counter(x['expires'] for g in guide.values() for x in g['links'] if today<=x['expires']<=limit).items()))

if __name__=='__main__':
    with open(sys.argv[1],encoding='utf8') as f:found=soon(json.load(f),datetime.now(timezone(timedelta(hours=9))).date().isoformat(),14)
    for day,count in found.items():print(f'::error::{count}件のリンクが{day}を過ぎると表示されなくなります')
    sys.exit(bool(found))
