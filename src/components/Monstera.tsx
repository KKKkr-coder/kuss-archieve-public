/** 右上角前景的虚化装饰叶片（RS 中的景深装饰；支持后台关闭或替换自定义图片） */
export default function Monstera({ imageUrl }: { imageUrl?: string }) {
  return (
    <div className="monstera" aria-hidden>
      {imageUrl ? (
        <img className="monstera__img" src={imageUrl} alt="" draggable={false} />
      ) : (
        <svg viewBox="0 0 400 400">
          <defs>
            <linearGradient id="leafA" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#4F7A3A" />
              <stop offset="1" stopColor="#1F3D1E" />
            </linearGradient>
            <linearGradient id="leafB" x1="1" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#3E6B30" />
              <stop offset="1" stopColor="#173117" />
            </linearGradient>
            <mask id="slits">
              <rect width="400" height="400" fill="#fff" />
              {[
                'M210 150 L120 92',
                'M215 175 L105 150',
                'M220 205 L110 215',
                'M228 235 L130 275',
                'M236 150 L300 80',
                'M240 180 L340 140',
                'M246 210 L350 210',
                'M250 240 L335 280',
              ].map((d, i) => (
                <path key={i} d={d} stroke="#000" strokeWidth="9" strokeLinecap="round" />
              ))}
            </mask>
          </defs>
          <g className="monstera__leaf monstera__leaf--back">
            <path
              d="M260 20 C340 10 410 70 400 150 C392 210 340 230 300 210 C260 190 230 130 260 20 Z"
              fill="url(#leafB)"
            />
          </g>
          <g className="monstera__leaf monstera__leaf--front" mask="url(#slits)">
            <path
              d="M226 60 C320 50 380 130 370 210 C360 290 290 320 236 300 C180 320 100 290 92 210 C84 130 140 60 226 60 Z"
              fill="url(#leafA)"
            />
            <path d="M230 70 C232 150 236 230 236 300" stroke="#2A4A22" strokeWidth="4" fill="none" opacity="0.6" />
          </g>
          <path d="M236 300 C250 340 270 370 300 400" stroke="#2C4A25" strokeWidth="8" fill="none" />
        </svg>
      )}
    </div>
  );
}
