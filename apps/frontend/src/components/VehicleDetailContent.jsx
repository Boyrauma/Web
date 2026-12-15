import { Link } from "react-router-dom";
import VehiclePhotoGallery from "./VehiclePhotoGallery";

function getVehicleNarrative(vehicle) {
  const slug = vehicle?.slug ?? "";
  const seatCount = vehicle?.seatCount ?? 0;

  const bySlug = {
    santafe: {
      fit: {
        summary: "Hợp với gia đình muốn đi cùng nhau theo lịch riêng.",
        points: [
          {
            title: "Chuyến đi gia đình",
            body: "Đi nghỉ cuối tuần, về quê hoặc thăm người thân theo giờ khởi hành của cả nhà."
          },
          {
            title: "Đón, tiễn sân bay",
            body: "Thống nhất giờ đón theo chuyến bay và điểm hẹn của gia đình."
          }
        ]
      },
      priority: {
        summary: "Thêm chỗ ngồi cho gia đình so với xe sedan 4 chỗ.",
        points: [
          {
            title: "Cân đối chỗ để hành lý",
            body: "Báo trước số vali hoặc xe đẩy trẻ em để nhà xe tư vấn cách xếp đồ phù hợp."
          },
          {
            title: "Chủ động điểm dừng",
            body: "Có thể hẹn trước những điểm cả nhà cần ghé hoặc nghỉ trên đường."
          }
        ]
      }
    },
    "vinfat-lux-a2-0": {
      fit: {
        summary: "Hợp với lịch công tác trong ngày hoặc chuyến đi có nhiều điểm hẹn.",
        points: [
          {
            title: "Đưa đón đối tác và khách riêng",
            body: "Đón khách tại khách sạn, văn phòng hoặc địa chỉ đã hẹn."
          },
          {
            title: "Đi công tác nhiều điểm",
            body: "Phù hợp khi cần ghé vài địa chỉ trong cùng một buổi hoặc một ngày."
          }
        ]
      },
      priority: {
        summary: "Dáng sedan gọn, thuận tiện khi di chuyển trong phố.",
        points: [
          {
            title: "Không gian riêng cho nhóm ít người",
            body: "Có không gian riêng để trò chuyện hoặc trao đổi công việc trên đường."
          },
          {
            title: "Đi theo lịch đã hẹn",
            body: "Thống nhất giờ đón và thứ tự các điểm đến theo lịch công việc."
          }
        ]
      }
    },
    "huyndai-solati": {
      fit: {
        summary: "Hợp với nhóm cần nhiều chỗ hơn xe gia đình và muốn đi cùng nhau.",
        points: [
          {
            title: "Du lịch cuối tuần",
            body: "Phù hợp cho nhóm bạn hoặc vài gia đình đi nghỉ cùng nhau."
          },
          {
            title: "Đi lễ, đi tỉnh",
            body: "Có thể lên lịch ghé nhiều điểm theo nhu cầu của nhóm."
          }
        ]
      },
      priority: {
        summary: "Khoang hành khách trần cao tạo cảm giác thoáng khi ngồi.",
        points: [
          {
            title: "Cả nhóm đi chung xe",
            body: "Cả nhóm dùng chung giờ khởi hành và điểm hẹn trong suốt chuyến."
          },
          {
            title: "Chuẩn bị chỗ để đồ",
            body: "Nếu nhóm mang nhiều vali, nên báo trước để nhà xe tư vấn theo số khách thực tế."
          }
        ]
      }
    },
    "huyndai-county": {
      fit: {
        summary: "Hợp với đoàn cưới hỏi hoặc hành hương cần đón khách tập trung.",
        points: [
          {
            title: "Đưa đón đoàn cưới hỏi",
            body: "Đón người thân ở điểm hẹn và đưa cả đoàn tới nơi tổ chức theo giờ đã thống nhất."
          },
          {
            title: "Chuyến hành hương trong ngày",
            body: "Phù hợp với lịch ghé một hoặc nhiều điểm lễ cùng đoàn."
          }
        ]
      },
      priority: {
        summary: "Đoàn có thể đi chung một xe nếu số khách phù hợp với sức chứa 29 chỗ.",
        points: [
          {
            title: "Dễ bố trí chỗ ngồi",
            body: "Có thể sắp xếp người thân hoặc các nhóm nhỏ ngồi gần nhau."
          },
          {
            title: "Dễ tập trung sau mỗi điểm dừng",
            body: "Trưởng đoàn có thể hẹn một điểm lên xe và một giờ xuất phát chung."
          }
        ]
      }
    },
    "huyndai-universe": {
      fit: {
        summary: "Hợp với đoàn đông cần xe riêng cho cả chuyến đi.",
        points: [
          {
            title: "Tour đường dài và chuyến liên tỉnh",
            body: "Phù hợp với chuyến đi liên tỉnh có lịch nghỉ và các điểm tham quan đã lên trước."
          },
          {
            title: "Đưa đón đoàn dự sự kiện",
            body: "Đón nhân viên hoặc khách mời tại điểm tập trung rồi đưa tới nơi tổ chức."
          }
        ]
      },
      priority: {
        summary: "Sức chứa 45 chỗ giúp hạn chế chia đoàn sang nhiều xe.",
        points: [
          {
            title: "Cùng giờ đến và giờ về",
            body: "Cả đoàn theo một lịch chung, thuận tiện khi điểm đến có giờ đón khách cố định."
          },
          {
            title: "Chủ động chuẩn bị chuyến dài",
            body: "Báo trước số khách, hành lý và các điểm nghỉ để nhà xe tư vấn lịch phù hợp."
          }
        ]
      }
    },
    "thaco-evergreen": {
      fit: {
        summary: "Hợp với hoạt động công ty, hội nhóm và sự kiện cần đưa đón theo giờ hẹn.",
        points: [
          {
            title: "Chuyến đi của công ty",
            body: "Đón nhân viên đi tham quan, sinh hoạt tập thể hoặc tham dự chương trình nội bộ."
          },
          {
            title: "Đưa đón hội nhóm và khách mời",
            body: "Phù hợp khi cần đón cả nhóm tại một địa điểm rồi đưa tới nơi tổ chức."
          }
        ]
      },
      priority: {
        summary: "Có thêm chỗ ngồi so với xe 29 chỗ cho đoàn cần đi chung.",
        points: [
          {
            title: "Thuận tiện điểm danh",
            body: "Người phụ trách đoàn có thể tập trung khách tại một xe trước giờ khởi hành."
          },
          {
            title: "Dễ hẹn lịch đón và về",
            body: "Thống nhất giờ đưa đón theo thời gian bắt đầu và kết thúc của chương trình."
          }
        ]
      }
    }
  };

  if (Object.hasOwn(bySlug, slug)) {
    return bySlug[slug];
  }

  if (seatCount <= 7) {
    return {
      fit: {
        summary: "Đi gia đình, sân bay và lịch công việc cần xe nhỏ gọn, dễ chốt giờ và dễ đi nhiều điểm.",
        points: [
          {
            title: "Chuyến gia đình và khách đi riêng",
            body: "Phù hợp lịch gia đình nhỏ, khách đi riêng hoặc những chuyến không cần xe quá nhiều chỗ."
          },
          {
            title: "Đón trả trong phố và sân bay",
            body: "Dễ xoay xở với lịch đón trả trong phố, đi sân bay hoặc di chuyển nhiều điểm trong ngày."
          }
        ]
      },
      priority: {
        summary: "Ưu tiên riêng tư, đúng giờ và cảm giác ngồi thoải mái cho nhóm ít người.",
        points: [
          {
            title: "Diện mạo chỉn chu khi tiếp khách",
            body: "Giữ cảm giác lịch sự và gọn gàng cho lịch công tác, gặp khách hoặc đưa đón cá nhân."
          },
          {
            title: "Dễ xếp xe khi lịch trình đã rõ",
            body: "Khi lịch trình đã rõ, xe nhỏ thường dễ xếp chuyến và giữ giờ hơn."
          }
        ]
      }
    };
  }

  if (seatCount <= 16) {
    return {
      fit: {
        summary: "Đoàn vừa, đi tỉnh, đi lễ hoặc lịch cần khoang xe thoáng hơn xe nhỏ.",
        points: [
          {
            title: "Đoàn vừa đi chung một xe",
            body: "Hợp nhóm khách không quá đông nhưng vẫn muốn đi cùng một xe cho dễ điều hành."
          },
          {
            title: "Chuyến đi lễ và đi tỉnh",
            body: "Dễ dùng cho lịch nội tỉnh, liên tỉnh hoặc các chuyến cuối tuần đi theo nhóm."
          }
        ]
      },
      priority: {
        summary: "Ưu tiên không gian ngồi, lên xuống tiện và giữ chuyến gọn cho nhóm tầm trung.",
        points: [
          {
            title: "Không gian thoáng cho chuyến dài",
            body: "Nếu chuyến đi kéo dài nhiều giờ, hãy cân nhắc chỗ ngồi và hành lý của cả nhóm khi chọn xe."
          },
          {
            title: "Dễ chốt giờ đón khi rõ số khách",
            body: "Khi đã có số khách tương đối chắc, nhà xe sẽ dễ chốt loại xe này và sắp giờ đón."
          }
        ]
      }
    };
  }

  return {
    fit: {
      summary: "Đoàn đông, tour riêng và các lịch sự kiện cần một xe đủ chỗ, dễ điều phối theo nhóm.",
      points: [
        {
          title: "Chuyến dài hoặc nhiều điểm dừng",
          body: "Những tuyến dài hoặc nhiều điểm dừng sẽ thuận hơn khi đoàn đi cùng một xe lớn."
        },
        {
          title: "Cưới hỏi và sự kiện",
          body: "Dòng xe lớn thường hợp các lịch cần đưa đón tập trung và giữ hình ảnh thống nhất cho cả đoàn."
        }
      ]
    },
    priority: {
      summary: "Ưu tiên gom đoàn gọn, rõ giờ đón trả và hạn chế chia khách sang nhiều xe khác nhau.",
      points: [
        {
          title: "Cả đoàn đi chung một xe",
          body: "Phù hợp các chuyến có đông khách, giúp giữ mọi người cùng một xe và dễ kiểm soát hành trình."
        },
        {
          title: "Điều phối đoàn theo lịch đã chốt",
          body: "Khi giờ đi, điểm đón và số khách đã rõ, việc xếp xe lớn sẽ mạch lạc và chắc chuyến hơn."
        }
      ]
    }
  };
}

function VehicleSuggestionGroup({ title, suggestion, heading: Heading }) {
  return (
    <section aria-label={title} className="vehicle-suggestion-group min-w-0 rounded-2xl bg-slate-100 p-3">
      <div>
        <Heading className="text-xs font-bold uppercase tracking-[0.14em] text-brand-amber">
          {title}
        </Heading>
        <p className="mt-1 text-sm leading-5 text-slate-600">{suggestion.summary}</p>
      </div>
      <ul className="vehicle-suggestion-points">
        {suggestion.points.map(({ title: pointTitle, body }) => (
          <li key={pointTitle} className="mt-2 border-t border-slate-200 pt-2 text-sm leading-5">
            <p className="font-bold text-brand-navy">{pointTitle}</p>
            <p className="mt-0.5 text-slate-600">{body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function VehicleOverview({ vehicle, hotline, bookingHref, embedded }) {
  const categoryName = vehicle.categoryName ?? vehicle.category?.name;
  const narrative = getVehicleNarrative(vehicle);
  const Heading = embedded ? "h3" : "h1";
  const GroupHeading = embedded ? "h4" : "h2";

  return (
    <div className="vehicle-info-card flex min-w-0 flex-col">
      {categoryName ? (
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-amber">
          {categoryName}
        </p>
      ) : null}
      <Heading className="mt-1.5 break-words text-3xl font-extrabold leading-tight text-brand-navy sm:text-4xl">{vehicle.name}</Heading>
      <div className="mt-1.5 flex flex-wrap gap-2">
        <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-brand-navy">
          {vehicle.seatCount} chỗ
        </span>
        {vehicle.isFeatured ? (
          <span className="inline-flex rounded-full bg-brand-sky px-3 py-1 text-xs font-bold text-brand-navy">
            Xe nổi bật
          </span>
        ) : null}
      </div>
      <p className="mt-2 text-sm leading-5 text-slate-600">
        {vehicle.description || vehicle.shortDescription}
      </p>
      <div className="vehicle-info-pairs mt-3 grid gap-2.5">
        <VehicleSuggestionGroup title="Chuyến đi phù hợp" suggestion={narrative.fit} heading={GroupHeading} />
        <VehicleSuggestionGroup title="Ưu điểm khi chọn xe" suggestion={narrative.priority} heading={GroupHeading} />
      </div>
      <div className="mt-auto flex flex-wrap justify-center gap-2 pt-3">
        <a
          href={`tel:${hotline}`}
          className="inline-flex min-h-11 min-w-28 items-center justify-center rounded-xl bg-[#14233c] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#9a5c00]"
        >
          Gọi tư vấn
        </a>
        <Link
          to={bookingHref}
          state={{ prefillBookingVehicle: true }}
          className="inline-flex min-h-11 min-w-28 items-center justify-center rounded-xl border border-brand-navy px-4 py-2 text-sm font-bold text-brand-navy transition hover:border-brand-amber hover:text-brand-amber"
        >
          Đặt lịch
        </Link>
      </div>
    </div>
  );
}

export default function VehicleDetailContent({
  vehicle,
  gallery,
  selectedImageUrl,
  onSelectImage,
  hotline,
  bookingHref,
  embedded = false
}) {
  const contactNumber = hotline ?? "0979860498";

  return (
    <div className={`vehicle-detail-content rounded-3xl border border-[#e4d5bb] bg-white/90 p-3 shadow-premium sm:p-5 ${embedded ? "xl:grid" : "mt-8"}`}>
      <section className={`vehicle-detail-main grid gap-5 sm:gap-6 ${embedded ? "items-start xl:items-stretch" : "items-start"}`}>
        <VehiclePhotoGallery
          key={vehicle.slug}
          vehicleName={vehicle.name}
          gallery={gallery}
          selectedImageUrl={selectedImageUrl}
          onSelectImage={onSelectImage}
        />
        <VehicleOverview
          vehicle={vehicle}
          hotline={contactNumber}
          bookingHref={bookingHref}
          embedded={embedded}
        />
      </section>
    </div>
  );
}
