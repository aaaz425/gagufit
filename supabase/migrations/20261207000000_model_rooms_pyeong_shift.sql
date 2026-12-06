-- 시드 모델룸 평형을 전용면적 기준으로 +2 - 치수·배치는 그대로
update public.model_rooms
set pyeong = pyeong + 2
where id in (
  '4-bed-top', '4-desk-window', '6-split', '6-bed-center',
  '8-zones', '8-dressing', '10-dining', '10-separate'
);
